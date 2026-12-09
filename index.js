const csv = require('csv-parser');
const fs = require('fs');
const { writeFile, readFile } = require('node:fs/promises');
const http = require('http');

function parseLocation(row) {
    const name = String(row.name ?? '').trim();
    const latitude = Number(row.latitude);
    const longitude = Number(row.longitude);

    return {
        name,
        latitude,
        longitude
    };
}

function validateLocation(row) {

    const name = row.name;
    const latitude = row.latitude;
    const longitude = row.longitude;
    const validNamePattern = /^[\p{L}\p{N} .'-]+$/u;

    const isValidLatitude = latitude >= -90 && latitude <=90;
    const isValidLongitude = longitude >= -180 && longitude <=180;

    if(!name || !Number.isFinite(latitude) || !Number.isFinite(longitude) || !isValidLatitude || 
    !isValidLongitude || !validNamePattern.test(name)) {
        console.error("Invalid data:", row);
        return false;
        }
        return true;
    }

    function readLocations(filePath) {

        console.log(`Reading locations from: ${filePath}`);

        return new Promise((resolve, reject) => {

            const locations = [];

            fs.createReadStream(filePath)
            .on('error', (error) => {
                console.error('Failed to read CSV:', error.message);
                reject(error);
            })
            .pipe(csv())
            .on('error', (error) => {
                console.error('Failed to read CSV:', error.message);
                reject(error);
            })
            .on('data', (row) => {
                const location = parseLocation(row);

                if(validateLocation(location)) {
                    locations.push(location);
                }
            })

            .on('end', () => {
                console.log(`Valid locations found: ${locations.length}`);
                resolve(locations);
            })
        });
    }

    function createMapHtml(locations) {

        console.log(`Creating map HTML with ${locations.length} locations`);

        const bounds = locations.map(({latitude, longitude}) => [
            latitude,
            longitude
            ]);
        const html = `

        <!DOCTYPE html>
        <html>
        <head>
            <link
            rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="crossorigin=""/>
            <script
                src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
                integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
                crossorigin="">
            </script>
            <style>
                #map {
                    height: 500px;
                    width: 100%;
                }
            </style>
        </head>

        <body>

            <div id="map"></div>

            <script>

                const locations = ${JSON.stringify(locations)};
                const bounds = ${JSON.stringify(bounds)};

                    const map = L.map('map');

                    if (bounds.length === 1) {
                        map.setView(bounds[0], 13);
                    } else {
                        map.fitBounds(bounds, {
                            padding: [30, 30],
                        });
                    }
                    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', 
                        {
                            maxZoom: 19,
                            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        }
                    ).addTo(map);

                    for(let i = 0; i < locations.length; i++){
                        L.marker([
                            locations[i].latitude, 
                            locations[i].longitude
                        ]).addTo(map);
                    }
            </script>
        </body>
    </html>
    `;
    
    return html;
}

    async function generateMap() {
        try {
            console.log('Starting map generation...');

            const locations = await readLocations('locations.csv');
            console.log(`Locations loaded: ${locations.length}`);

            if (locations.length === 0) {
                throw new Error('No valid locations found.');
            }

            const html = createMapHtml(locations);
            console.log('HTML created successfully');

            await writeFile('map.html', html, 'utf8');
            console.log('map.html created successfully');

        } catch (error) {
            console.error(`Error while generating map: ${error.message}`);
        }
    }

    async function startServer(){
        await generateMap();

    const server = http.createServer(async (req, res) => {
        try {
            const html = await readFile('map.html', 'utf-8');
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(html);
        } catch (error) {
            res.statusCode = 500;
            console.log(`Internal server error: ${error.message}`);
            res.end('Internal server error'); 
        }
      
        });
        server.listen(3000);
    }

    startServer();
    