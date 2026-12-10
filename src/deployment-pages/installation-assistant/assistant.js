const loopbackHosts = ["localhost", "127.0.0.1", "[::1]"]
if (loopbackHosts.includes(location.hostname)) {
  document.getElementById("local-preview").hidden = false
}
