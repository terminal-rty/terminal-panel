resource "oci_core_vcn" "panel" {
  compartment_id = var.compartment_ocid
  display_name   = "terminal-panel-vcn"
  dns_label      = "terminalpanel"
  cidr_blocks    = ["10.0.0.0/16"]
}

resource "oci_core_internet_gateway" "panel" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.panel.id
  display_name   = "terminal-panel-igw"
  enabled        = true
}

resource "oci_core_route_table" "panel" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.panel.id
  display_name   = "terminal-panel-rt"

  route_rules {
    description       = "Default route to the internet gateway"
    destination       = "0.0.0.0/0"
    destination_type  = "CIDR_BLOCK"
    network_entity_id = oci_core_internet_gateway.panel.id
  }
}

resource "oci_core_security_list" "panel" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.panel.id
  display_name   = "terminal-panel-security-list"

  egress_security_rules {
    description      = "Allow outbound traffic for the panel, Xray, packages and certificate issuance"
    protocol         = "all"
    destination      = "0.0.0.0/0"
    destination_type = "CIDR_BLOCK"
  }

  ingress_security_rules {
    description = "SSH (optional; restrict ssh_allowed_cidr when using an SSH key)"
    protocol    = "6"
    source      = var.ssh_allowed_cidr
    source_type = "CIDR_BLOCK"

    tcp_options {
      min = 22
      max = 22
    }
  }

  ingress_security_rules {
    description = "HTTP for Let's Encrypt validation and HTTPS redirect"
    protocol    = "6"
    source      = "0.0.0.0/0"
    source_type = "CIDR_BLOCK"

    tcp_options {
      min = 80
      max = 80
    }
  }

  ingress_security_rules {
    description = "HTTPS panel through Caddy"
    protocol    = "6"
    source      = "0.0.0.0/0"
    source_type = "CIDR_BLOCK"

    tcp_options {
      min = 443
      max = 443
    }
  }

  ingress_security_rules {
    description = "VLESS + REALITY local Xray node"
    protocol    = "6"
    source      = "0.0.0.0/0"
    source_type = "CIDR_BLOCK"

    tcp_options {
      min = 24443
      max = 24443
    }
  }
}

resource "oci_core_subnet" "panel" {
  compartment_id             = var.compartment_ocid
  vcn_id                     = oci_core_vcn.panel.id
  display_name               = "terminal-panel-subnet"
  dns_label                  = "panel"
  cidr_block                 = "10.0.1.0/24"
  route_table_id             = oci_core_route_table.panel.id
  security_list_ids          = [oci_core_security_list.panel.id]
  prohibit_public_ip_on_vnic = false
}
