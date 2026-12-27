output "instance_id" {
  description = "OCID of the TERMINAL Panel compute instance."
  value       = oci_core_instance.panel.id
}

output "public_ip" {
  description = "Ephemeral public IPv4 address of the instance. It can change if the instance is stopped/replaced."
  value       = oci_core_instance.panel.public_ip
}

output "panel_url" {
  description = "HTTPS panel URL. Wait 2-3 minutes after apply for cloud-init and the Let's Encrypt IP certificate; then create the owner account immediately."
  value       = "https://${oci_core_instance.panel.public_ip}/login.html"
}

output "xray_endpoint" {
  description = "Public VLESS + REALITY endpoint for the Local Node."
  value       = "${oci_core_instance.panel.public_ip}:24443"
}

output "xray_port" {
  description = "Public TCP port of the Local Node Xray inbound."
  value       = 24443
}

output "availability_domain" {
  description = "Availability domain chosen for the Always Free Micro instance."
  value       = local.selected_availability_domain
}
