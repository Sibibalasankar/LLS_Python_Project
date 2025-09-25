// Measurement extraction and display functions
function extractMeasurements(text) {
    extractedMeasurements = [];
    console.log('Extracted text:', text); // Debug log
    
    // Enhanced regular expressions to find measurements
    const patterns = [
        // Standard measurements with units
        /(\d+(?:\.\d+)?)\s*(mm|cm|m|in|ft|″|\'|MM|CM|M|IN|FT)/gi,
        // Dimensions with x (e.g., 50x30)
        /(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|in|ft|MM|CM|M|IN|FT)?/gi,
        // Radius (R25, R 25)
        /R\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|in|ft|MM|CM|M|IN|FT)?/gi,
        // Diameter (∅30, Ø30, D30)
        /[∅ØD]\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|in|ft|MM|CM|M|IN|FT)?/gi,
        // Angles (90°, 45 deg)
        /(\d+(?:\.\d+)?)\s*[°deg|DEG]/gi,
        // Just numbers that might be measurements (contextual)
        /(?:^|\s)(\d{1,4}(?:\.\d{1,3})?)\s*(?=\s|$)/gm
    ];
    
    let measurementId = 1;
    let foundMeasurements = new Set(); // Avoid duplicates
    
    // Process each pattern
    patterns.forEach((pattern, patternIndex) => {
        let match;
        while ((match = pattern.exec(text)) !== null) {
            let measurement, unit = 'mm', type = 'Linear';
            
            switch(patternIndex) {
                case 0: // Standard measurements
                    measurement = match[1];
                    unit = match[2] ? match[2].toLowerCase() : 'mm';
                    break;
                case 1: // Dimensions (x format)
                    measurement = match[1] + 'x' + match[2];
                    unit = match[3] ? match[3].toLowerCase() : 'mm';
                    type = 'Dimension';
                    break;
                case 2: // Radius
                    measurement = match[1];
                    unit = (match[2] ? match[2].toLowerCase() : 'mm') + ' (R)';
                    type = 'Radius';
                    break;
                case 3: // Diameter
                    measurement = match[1];
                    unit = (match[2] ? match[2].toLowerCase() : 'mm') + ' (∅)';
                    type = 'Diameter';
                    break;
                case 4: // Angles
                    measurement = match[1];
                    unit = '°';
                    type = 'Angle';
                    break;
                case 5: // Contextual numbers
                    measurement = match[1];
                    // Only include if it looks like a reasonable measurement
                    if (parseFloat(measurement) < 0.1 || parseFloat(measurement) > 10000) {
                        continue;
                    }
                    unit = 'mm (estimated)';
                    type = 'Estimated';
                    break;
            }
            
            const measurementKey = `${measurement}_${unit}`;
            if (measurement && !foundMeasurements.has(measurementKey)) {
                foundMeasurements.add(measurementKey);
                
                extractedMeasurements.push({
                    id: measurementId++,
                    value: measurement,
                    unit: unit,
                    type: type,
                    location: 'Detected from text',
                    originalText: match[0].trim(),
                    x: Math.random() * (currentPdfCanvas ? currentPdfCanvas.width : 400),
                    y: Math.random() * (currentPdfCanvas ? currentPdfCanvas.height : 300)
                });
            }
        }
    });
    
    // Sort by value if numeric
    extractedMeasurements.sort((a, b) => {
        const aVal = parseFloat(a.value);
        const bVal = parseFloat(b.value);
        if (!isNaN(aVal) && !isNaN(bVal)) {
            return aVal - bVal;
        }
        return 0;
    });
    
    console.log('Found measurements:', extractedMeasurements); // Debug log
    
    if (extractedMeasurements.length === 0) {
        showStatus('No measurements detected in the document. The image may need better quality or the text might not be clear enough.', 'error');
        // Still show the drawing but with empty measurements
    } else {
        showStatus(`Successfully detected ${extractedMeasurements.length} measurements!`, 'success');
    }
    
    displayMeasurements();
}

function displayMeasurements() {
    const tbody = document.getElementById('measurementsBody');
    tbody.innerHTML = '';
    
    if (extractedMeasurements.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="4" style="text-align: center; color: #666; font-style: italic;">
                No measurements detected. Try uploading a clearer image or check if the drawing contains readable text.
            </td>
        `;
        tbody.appendChild(row);
        return;
    }
    
    // Clear existing markers
    clearMeasurementMarkers();
    
    extractedMeasurements.forEach(measurement => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${measurement.id}</td>
            <td>${measurement.value}</td>
            <td>${measurement.unit}</td>
            <td>${measurement.type || measurement.location}</td>
        `;
        tbody.appendChild(row);
        
        // Add visual markers on the drawing
        if (currentPdfCanvas) {
            addMeasurementMarker(measurement);
        }
    });
}

function clearMeasurementMarkers() {
    const container = document.querySelector('.canvas-container');
    measurementMarkers.forEach(marker => {
        if (marker && marker.parentNode === container) {
            container.removeChild(marker);
        }
    });
    measurementMarkers = [];
}

function addMeasurementMarker(measurement) {
    const container = document.querySelector('.canvas-container');
    const marker = document.createElement('div');
    marker.className = 'measurement-point';
    marker.style.left = measurement.x + 'px';
    marker.style.top = measurement.y + 'px';
    marker.dataset.id = measurement.id;
    
    const label = document.createElement('div');
    label.className = 'measurement-label';
    label.textContent = measurement.id;
    marker.appendChild(label);
    
    container.appendChild(marker);
    measurementMarkers.push(marker);
    
    // Add click event to highlight measurement
    marker.addEventListener('click', () => {
        highlightMeasurement(measurement.id);
    });
}

function highlightMeasurement(id) {
    // Clear all highlights first
    clearHighlights();
    
    // Find and highlight the selected measurement
    measurementMarkers.forEach(marker => {
        if (parseInt(marker.dataset.id) === id) {
            marker.classList.add('highlighted');
            
            // Scroll to the measurement in the table
            const tableRow = document.querySelector(`#measurementsBody tr:nth-child(${id})`);
            if (tableRow) {
                tableRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
                tableRow.style.backgroundColor = '#e3f2fd';
                setTimeout(() => {
                    tableRow.style.backgroundColor = '';
                }, 2000);
            }
        }
    });
}

function highlightAllMeasurements() {
    measurementMarkers.forEach(marker => {
        marker.classList.add('highlighted');
    });
}

function clearHighlights() {
    measurementMarkers.forEach(marker => {
        marker.classList.remove('highlighted');
    });
}

function sortAndHighlight(sortBy) {
    if (sortBy === 'id') {
        extractedMeasurements.sort((a, b) => a.id - b.id);
    } else if (sortBy === 'value') {
        extractedMeasurements.sort((a, b) => {
            const aVal = parseFloat(a.value);
            const bVal = parseFloat(b.value);
            if (!isNaN(aVal) && !isNaN(bVal)) {
                return aVal - bVal;
            }
            return 0;
        });
    }
    
    // Update the table display
    displayMeasurements();
    
    // Highlight all markers temporarily
    highlightAllMeasurements();
    setTimeout(clearHighlights, 2000);
}

function exportToExcel() {
    if (extractedMeasurements.length === 0) {
        showStatus('No measurements to export!', 'error');
        return;
    }
    
    let csvContent = "ID,Measurement,Unit,Type,Original Text\n";
    
    extractedMeasurements.forEach(measurement => {
        csvContent += `${measurement.id},"${measurement.value}","${measurement.unit}","${measurement.type || 'Detected'}","${measurement.originalText || ''}"\n`;
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'extracted_measurements.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showStatus(`${extractedMeasurements.length} measurements exported successfully!`, 'success');
}