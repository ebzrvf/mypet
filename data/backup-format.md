# MyPet — Data & Backup Format

MyPet stores all data locally in your browser's `localStorage` under the key `mypet_uz_prod_v1`.
Nothing is sent to any external server unless you explicitly tap **Send report to Telegram** inside the Telegram app.

## JSON Backup Schema (`mypet-backup.json`)

```json
{
  "houses": [
    {
      "id": "h_...",
      "label": "House #14",
      "type": "yard | apartment | farm | dacha",
      "regionId": "tashkent_city",
      "district": "Chilonzor tumani",
      "mahalla": "10-kvartal, 14-uy",
      "phone": "+998 90 123-45-67",
      "notes": ""
    }
  ],
  "animals": [
    {
      "id": "a_...",
      "houseId": "h_...",
      "species": "dog | cat | cow | sheep | goat | horse | chicken | rabbit | bird",
      "category": "pet | livestock",
      "name": "Rex",
      "totalCount": 1,
      "vaccinatedCount": 1,
      "vaccines": ["rabies", "dhpp"],
      "tagOrPassport": "UZ-900123",
      "lastVaccineDate": "2026-06-15",
      "nextVaccineDate": "2027-06-15",
      "sterilized": false,
      "vetName": "District Vet Clinic",
      "notes": ""
    }
  ]
}
```

## CSV Export (`mypet-uzbekistan-report.csv`)
UTF-8 with BOM so Microsoft Excel, Google Sheets, and Apple Numbers open Uzbek/Russian text cleanly.
