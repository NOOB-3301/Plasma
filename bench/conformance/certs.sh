#!/bin/sh
# A certificate authority for one run, and a certificate for the names WPT uses.
set -eu
dir=$1; mkdir -p "$dir"; cd "$dir"
names=""
for host in wpt.localhost not-wpt.localhost; do
  for sub in "" www. www1. www2. www.www. www1.www. www2.www. www.www1. www1.www1. www2.www1. www.www2. www1.www2. www2.www2. xn--lve-6lad. www.xn--lve-6lad. www1.xn--lve-6lad. www2.xn--lve-6lad. xn--n8j6ds53lwwkrqhv28a. www.xn--n8j6ds53lwwkrqhv28a. www1.xn--n8j6ds53lwwkrqhv28a. www2.xn--n8j6ds53lwwkrqhv28a.; do names="$names,DNS:$sub$host"; done
done
openssl ecparam -name prime256v1 -genkey -noout -out ca.key
printf '[req]\ndistinguished_name=d\n[d]\n[ca]\nbasicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign,cRLSign\nsubjectKeyIdentifier=hash\n[leaf]\nbasicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=%s\n' "${names#,}" > c.cnf
openssl req -x509 -new -key ca.key -sha256 -days 30 -subj "/CN=WPT test authority" -config c.cnf -extensions ca -out cacert.pem
openssl ecparam -name prime256v1 -genkey -noout -out host.key
openssl req -new -key host.key -subj "/CN=wpt.localhost" -config c.cnf -out host.csr
openssl x509 -req -in host.csr -CA cacert.pem -CAkey ca.key -CAcreateserial -days 30 -sha256 -extfile c.cnf -extensions leaf -out host.pem
