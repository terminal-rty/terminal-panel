terraform {
  required_version = ">= 1.5.0"

  required_providers {
    oci = {
      source  = "oracle/oci"
      version = ">= 6.30.0, < 11.0.0"
    }
  }
}

# Oracle Resource Manager injects the tenancy, compartment and authentication
# settings. Only the region is needed here.
provider "oci" {
  region = var.region
}
