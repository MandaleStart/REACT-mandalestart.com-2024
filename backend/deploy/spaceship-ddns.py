#!/usr/bin/env python3
import ipaddress
import json
import os
import re
import socket
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen


API_BASE_URL = "https://spaceship.dev/api/v1"
PUBLIC_IP_URL = "https://api.ipify.org"
DEFAULT_TTL = 600


def required_setting(name):
    value = os.environ.get(name, "").strip()
    if not value:
        raise ValueError(f"{name} must be set in the service environment file.")
    return value


def public_ipv4():
    request = Request(PUBLIC_IP_URL, headers={"User-Agent": "mandalestart-ddns/1.0"})
    with urlopen(request, timeout=15) as response:
        value = response.read(64).decode("ascii").strip()
    address = ipaddress.ip_address(value)
    if address.version != 4:
        raise ValueError("The public IP endpoint did not return an IPv4 address.")
    return str(address)


def current_ipv4(hostname):
    try:
        return {
            result[4][0]
            for result in socket.getaddrinfo(
                hostname, None, family=socket.AF_INET, type=socket.SOCK_STREAM
            )
        }
    except socket.gaierror:
        return set()


def is_valid_domain_name(value):
    labels = value.split(".")
    return len(labels) >= 2 and all(
        len(label) <= 63
        and re.fullmatch(r"[a-z0-9](?:[a-z0-9-]*[a-z0-9])?", label)
        for label in labels
    )


def update_record(domain, record_name, address, ttl, api_key, api_secret):
    payload = json.dumps(
        {
            "force": True,
            "items": [
                {
                    "type": "A",
                    "name": record_name,
                    "address": address,
                    "ttl": ttl,
                }
            ],
        }
    ).encode("utf-8")
    request = Request(
        f"{API_BASE_URL}/dns/records/{quote(domain, safe='')}",
        data=payload,
        method="PUT",
        headers={
            "X-API-Key": api_key,
            "X-API-Secret": api_secret,
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "mandalestart-ddns/1.0",
        },
    )
    with urlopen(request, timeout=20) as response:
        if response.status not in (200, 201, 202, 204):
            raise RuntimeError(f"Spaceship returned unexpected HTTP status {response.status}.")


def main():
    domain = required_setting("SPACESHIP_DOMAIN").lower().rstrip(".")
    record_name = required_setting("SPACESHIP_RECORD_NAME").lower().rstrip(".")
    api_key = required_setting("SPACESHIP_API_KEY")
    api_secret = required_setting("SPACESHIP_API_SECRET")
    ttl_value = os.environ.get("SPACESHIP_TTL", str(DEFAULT_TTL)).strip()

    if not is_valid_domain_name(domain):
        raise ValueError("SPACESHIP_DOMAIN is not a valid DNS name.")
    if not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]*[a-z0-9])?", record_name):
        raise ValueError("SPACESHIP_RECORD_NAME must be a single DNS label.")

    try:
        ttl = int(ttl_value)
    except ValueError as error:
        raise ValueError("SPACESHIP_TTL must be an integer.") from error
    if not 300 <= ttl <= 86400:
        raise ValueError("SPACESHIP_TTL must be between 300 and 86400 seconds.")

    hostname = f"{record_name}.{domain}"
    address = public_ipv4()
    if address in current_ipv4(hostname):
        print(f"{hostname} already resolves to the current public IPv4.")
        return

    update_record(domain, record_name, address, ttl, api_key, api_secret)
    print(f"Updated {hostname} to the current public IPv4.")


if __name__ == "__main__":
    try:
        main()
    except (HTTPError, URLError, OSError, RuntimeError, ValueError) as error:
        print(f"DDNS update failed: {error}", file=sys.stderr)
        sys.exit(1)
