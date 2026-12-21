"""Preview, then import a CSV of customers (deduped by phone, then email).

Run: DESKWISE_API_KEY=dk_live_... python examples/import_contacts.py customers.csv
"""
import sys

from deskwise import Deskwise

dw = Deskwise()
csv = open(sys.argv[1], encoding="utf-8").read()
print(dw.contacts.import_csv(csv, dry_run=True))
if input("Import? [y/N] ").lower() == "y":
    print(dw.contacts.import_csv(csv))
