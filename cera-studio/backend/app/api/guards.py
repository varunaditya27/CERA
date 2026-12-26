import ipaddress
from fastapi import HTTPException, Request

def local(request: Request):
    try:
        if request.client and ipaddress.ip_address(request.client.host).is_loopback:
            return
    except ValueError:
        pass
    raise HTTPException(403,"Loopback access required")

