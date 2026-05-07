#!/usr/bin/env bash
# Download the South Sudan OSM extract and pre-process it for OSRM.
# Run once before `docker compose up`.
set -euo pipefail

mkdir -p ../osrm-data && cd ../osrm-data

if [ ! -f south-sudan-latest.osm.pbf ]; then
  echo "📥 Downloading South Sudan OSM extract from Geofabrik…"
  curl -L -o south-sudan-latest.osm.pbf \
    https://download.geofabrik.de/africa/south-sudan-latest.osm.pbf
fi

echo "⚙️  Pre-processing with OSRM (driving profile)…"
docker run --rm -v "$PWD:/data" osrm/osrm-backend osrm-extract -p /opt/car.lua /data/south-sudan-latest.osm.pbf
docker run --rm -v "$PWD:/data" osrm/osrm-backend osrm-partition /data/south-sudan-latest.osrm
docker run --rm -v "$PWD:/data" osrm/osrm-backend osrm-customize /data/south-sudan-latest.osrm

echo "✅ OSRM ready. Now run: docker compose up -d"
