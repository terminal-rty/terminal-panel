variable "tenancy_ocid" {
  type        = string
  description = "OCI tenancy OCID. Oracle Resource Manager fills this in automatically."
  validation {
    condition     = can(regex("^ocid1\\.tenancy\\.", var.tenancy_ocid))
    error_message = "tenancy_ocid must be an OCI tenancy OCID starting with ocid1.tenancy."
  }
}

variable "compartment_ocid" {
  type        = string
  description = "OCI compartment OCID for the instance and network. Oracle Resource Manager fills this in automatically."
  validation {
    condition     = can(regex("^ocid1\\.(compartment|tenancy)\\.", var.compartment_ocid))
    error_message = "compartment_ocid must be an OCI compartment (or tenancy) OCID."
  }
}

variable "region" {
  type        = string
  description = "OCI region identifier (for example eu-frankfurt-1). Use the tenancy home region so Always Free resources stay free; Oracle Resource Manager fills this in automatically."
  validation {
    condition     = length(trimspace(var.region)) > 0
    error_message = "region must not be empty."
  }
}

variable "availability_domain" {
  type        = string
  default     = ""
  description = "Optional availability domain name (for example Uocm:PHX-AD-1). Leave empty to pick the first AD where VM.Standard.E2.1.Micro is offered; set it if Oracle reports out-of-capacity."
  validation {
    condition     = trimspace(var.availability_domain) == "" || can(regex("^[A-Za-z0-9]+:[A-Za-z0-9-]+-AD-[0-9]+$", trimspace(var.availability_domain)))
    error_message = "availability_domain must be empty or look like Uocm:PHX-AD-1."
  }
}

variable "ssh_public_key" {
  type        = string
  default     = ""
  description = "Optional SSH public key (for example the contents of ~/.ssh/id_ed25519.pub) for the ubuntu user. Leave empty for browser-only management."

  validation {
    condition = trimspace(var.ssh_public_key) == "" || can(regex(
      "^(ssh-(rsa|ed25519)|ecdsa-sha2-nistp(256|384|521)|sk-[a-z0-9@.-]+) [A-Za-z0-9+/=]+( .*)?$",
      trimspace(var.ssh_public_key)
    ))
    error_message = "ssh_public_key must be empty or a single OpenSSH public key line (for example ssh-ed25519 AAAA...)."
  }
}

variable "ssh_allowed_cidr" {
  type        = string
  default     = "0.0.0.0/0"
  description = "Source IPv4 CIDR allowed to reach SSH (TCP 22). Restrict it to your own IP when you add an SSH key."
  validation {
    condition     = can(cidrnetmask(var.ssh_allowed_cidr))
    error_message = "ssh_allowed_cidr must be a valid IPv4 CIDR block, for example 203.0.113.10/32."
  }
}

variable "boot_volume_size_in_gbs" {
  type        = number
  default     = 50
  description = "Boot volume size in GB. Oracle Always Free includes 200 GB of total block storage, so keep this between 50 and 200."
  validation {
    condition     = var.boot_volume_size_in_gbs >= 50 && var.boot_volume_size_in_gbs <= 200
    error_message = "boot_volume_size_in_gbs must be between 50 and 200 GB."
  }
}
