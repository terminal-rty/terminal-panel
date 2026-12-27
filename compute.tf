data "oci_identity_availability_domains" "available" {
  compartment_id = var.tenancy_ocid
}

locals {
  requested_availability_domain = trimspace(var.availability_domain)
  candidate_availability_domains = (
    local.requested_availability_domain != ""
    ? [local.requested_availability_domain]
    : [for ad in data.oci_identity_availability_domains.available.availability_domains : ad.name]
  )
}

# VM.Standard.E2.1.Micro is an Always Free shape, but it is not offered in every
# availability domain. Check each candidate AD before choosing one.
data "oci_core_shapes" "micro" {
  count               = length(local.candidate_availability_domains)
  compartment_id      = var.compartment_ocid
  availability_domain = local.candidate_availability_domains[count.index]
  shape               = "VM.Standard.E2.1.Micro"
}

locals {
  availability_domains_with_micro = [
    for i, ad in local.candidate_availability_domains :
    ad if length([
      for shape in data.oci_core_shapes.micro[i].shapes :
      shape if upper(trimspace(shape.name)) == "VM.STANDARD.E2.1.MICRO"
    ]) > 0
  ]
  selected_availability_domain = try(local.availability_domains_with_micro[0], null)
}

data "oci_core_images" "ubuntu" {
  compartment_id           = var.compartment_ocid
  operating_system         = "Canonical Ubuntu"
  operating_system_version = "24.04"
  shape                    = "VM.Standard.E2.1.Micro"
  state                    = "AVAILABLE"
  sort_by                  = "TIMECREATED"
  sort_order               = "DESC"
}

locals {
  ubuntu_images = [
    for image in data.oci_core_images.ubuntu.images :
    image if !can(regex("(?i)(minimal|aarch64|arm64)", image.display_name))
  ]
  selected_image_id = try(local.ubuntu_images[0].id, null)
}

resource "oci_core_instance" "panel" {
  availability_domain = coalesce(local.selected_availability_domain, "UNKNOWN_AD")
  compartment_id      = var.compartment_ocid
  display_name        = "terminal-panel"
  shape               = "VM.Standard.E2.1.Micro"

  create_vnic_details {
    subnet_id        = oci_core_subnet.panel.id
    assign_public_ip = true
    display_name     = "terminal-panel-vnic"
    hostname_label   = "terminal-panel"
  }

  source_details {
    source_type             = "image"
    source_id               = coalesce(local.selected_image_id, "UNKNOWN_IMAGE")
    boot_volume_size_in_gbs = var.boot_volume_size_in_gbs
  }

  metadata = merge(
    {
      user_data = base64encode(file("${path.module}/cloud-init.yaml"))
    },
    trimspace(var.ssh_public_key) != "" ? {
      ssh_authorized_keys = trimspace(var.ssh_public_key)
    } : {}
  )

  lifecycle {
    precondition {
      condition     = local.selected_availability_domain != null
      error_message = "VM.Standard.E2.1.Micro was not found in any candidate availability domain. Deploy in your Always Free home region, or set availability_domain to the AD shown for Always Free Micro instances in the Oracle console."
    }

    precondition {
      condition     = local.selected_image_id != null
      error_message = "No Canonical Ubuntu 24.04 image for VM.Standard.E2.1.Micro was found in this compartment and region."
    }
  }
}
