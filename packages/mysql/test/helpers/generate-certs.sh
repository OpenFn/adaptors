#!/usr/bin/env bash
# Generates a test CA, a server certificate for localhost/127.0.0.1 and a client
# certificate into ./certs. For local testing only.
set -euo pipefail

cd "$(dirname "$0")"
mkdir -p certs
cd certs

openssl req -x509 -newkey rsa:2048 -nodes -days 825 -sha256 \
  -subj "/CN=MySQL-Test-CA" -keyout ca-key.pem -out ca.pem

sign() { # name, CN, extensions
  openssl req -newkey rsa:2048 -nodes -subj "/CN=$2" \
    -keyout "$1-key.pem" -out "$1.csr"
  openssl x509 -req -in "$1.csr" -CA ca.pem -CAkey ca-key.pem -CAcreateserial \
    -days 825 -sha256 -out "$1-cert.pem" -extfile <(printf '%b' "$3")
  rm -f "$1.csr"
}

sign server mysql 'subjectAltName=DNS:localhost,IP:127.0.0.1\nextendedKeyUsage=serverAuth'
sign client mysql-client 'extendedKeyUsage=clientAuth'
rm -f ca.srl

# The container runs MySQL as another user, so it must be able to read the key.
chmod 644 ./*.pem
echo "Certificates written to $(pwd)"
