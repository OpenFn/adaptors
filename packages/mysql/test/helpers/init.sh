#!/usr/bin/env bash
# Runs on first start. Requires TLS for MYSQL_USER and adds `app_x509`, a user
# that must also present a client certificate signed by the test CA.
mysql -uroot -p"$MYSQL_ROOT_PASSWORD" <<SQL
ALTER USER '$MYSQL_USER'@'%' REQUIRE SSL;
CREATE USER 'app_x509'@'%' IDENTIFIED BY '$MYSQL_PASSWORD' REQUIRE X509;
GRANT ALL PRIVILEGES ON \`$MYSQL_DATABASE\`.* TO 'app_x509'@'%';
SQL
