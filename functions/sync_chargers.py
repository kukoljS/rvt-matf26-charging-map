import json
import os
import urllib.parse
import urllib.request
from decimal import Decimal

from functions.db import table
from functions.towns import town_from_address

OCM_URL = "https://api.openchargemap.io/v3/poi"


def fetch_chargers():
    """Downloads every charger in Serbia from Open Charge Map, as a list of dicts."""
    # TODO: the same URL you called with curl: key, countrycode, maxresults, compact, verbose.
    #       The key comes from os.environ["OCM_API_KEY"], never write it into the code.
    # TODO: download it with urllib.request and return json.load(response)
    url = OCM_URL + "?" + urllib.parse.urlencode({
        "key": os.environ["OCM_API_KEY"],
        "countrycode": "RS",        
        "maxresults": 10000,
        "compact": True,
        "verbose": False,
    })

    request = urllib.request.Request(
        url,
        headers={"User-Agent": "ev-chargers-matf/1.0"},
    )

    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)
    
    #raise NotImplementedError


def to_item(charger):
    """One OCM charger (see docs/ocm-primer.json) -> one item for our DynamoDB table."""
    # TODO: keep only what the page needs ("Prikaz na mapi" in projekat.pdf):
    #       chargerId (the primary key, a string), town (town_from_address, for searching), townRaw (as OCM wrote it),
    #       title, addressLine1, postcode, latitude, longitude, numberOfPoints, isRecentlyVerified
    # Hint: boto3 refuses Python floats; DynamoDB numbers must be Decimal(str(value)).
    # Hint: DynamoDB refuses an empty string as an index key.
    chargerId = str(charger["ID"])
    town = town_from_address(charger.get("AddressInfo", {}))
    townRaw = charger.get("AddressInfo", {}).get("Town", "")
    title = charger.get("AddressInfo", {}).get("Title", "")
    addressLine1 = charger.get("AddressInfo", {}).get("AddressLine1", "")
    postcode = charger.get("AddressInfo", {}).get("Postcode", "")
    latitude = Decimal(str(charger.get("AddressInfo", {}).get("Latitude", 0 )))
    longitude = Decimal(str(charger.get("AddressInfo", {}).get("Longitude", 0   )))
    numberOfPoints = charger.get("NumberOfPoints", 0)
    isRecentlyVerified = charger.get("IsRecentlyVerified", False)
    power = charger.get("Connections", [{}])[0].get("PowerKW", None)
    return {   
        
        "chargerId": chargerId,
        "town": town,
        "townRaw": townRaw,
        "title": title,
        "address": addressLine1,   
        "postcode": postcode,
        "latitude": latitude,
        "longitude": longitude,
        "numberOfPoints": numberOfPoints,
        "isRecentlyVerified": isRecentlyVerified,
        "power": power
    }


def handler(event, context):
    # TODO: fetch the chargers, turn each one into an item and write them all into the table.
    #       table.batch_writer() writes many items at once.
    # TODO: return something short to look at in the logs, for example how many chargers were written
    chargers = fetch_chargers()
    items = [to_item(charger) for charger in chargers]
    with table.batch_writer() as batch:
        for item in items:
            batch.put_item(Item=item)
    return {"statusCode": 200, "body": f"Wrote {len(items)} chargers to DynamoDB."}

