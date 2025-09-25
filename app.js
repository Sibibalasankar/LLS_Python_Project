// Global variables
let extractedMeasurements = [];
let currentPdfCanvas = null;
let measurementMarkers = [];

// Initialize file upload handling
document.addEventListener('DOMContentLoaded', function() {
    const uploadSection = document.getElementById('uploadSection');
    const fileInput = document.getElementById('fileInput');

    uploadSection.addEventListener('click', () => {
        fileInput.click();
    });

    uploadSection.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadSection.classList.add('dragover');
    });

    uploadSection.addEventListener('dragleave', () => {
        uploadSection.classList.remove('dragover');
    });

    uploadSection.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadSection.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileUpload(files[0]);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });
});

// Main file processing function
async function handleFileUpload(file) {
    const supportedTypes = [
        'application/pdf',
        'image/jpeg',
        'image/jpg', 
        'image/png',
        'image/bmp',
        'image/gif',
        'image/tiff',
        'image/webp'
    ];
    
    if (!supportedTypes.includes(file.type)) {
        showStatus('Please upload a PDF or image file (JPG, PNG, BMP, GIF, TIFF, WebP).', 'error');
        return;
    }

    showStatus('File uploaded successfully. Starting analysis...', 'info');
    document.getElementById('processingSection').style.display = 'block';
    
    try {
        if (file.type === 'application/pdf') {
            await processPDF(file);
        } else {
            await processImage(file);
        }
    } catch (error) {
        showStatus('Error processing file: ' + error.message, 'error');
        document.getElementById('processingSection').style.display = 'none';
    }
}

// PDF processing
async function processPDF(file) {
    updateProgress(10, 'Loading PDF...');
    
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({data: arrayBuffer}).promise;
    
    updateProgress(30, 'Rendering first page...');
    
    // Get first page
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({scale: 1.5});
    
    const canvas = document.getElementById('drawingCanvas');
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    
    const renderContext = {
        canvasContext: context,
        viewport: viewport
    };
    
    await page.render(renderContext).promise;
    currentPdfCanvas = canvas;
    
    updateProgress(60, 'Analyzing drawing for measurements...');
    
    // Convert canvas to image for OCR
    const imageData = canvas.toDataURL('image/png');
    
    updateProgress(80, 'Extracting text and measurements...');
    
    // Perform OCR
    await performOCR(imageData);
    
    updateProgress(100, 'Analysis complete!');
    
    setTimeout(() => {
        document.getElementById('processingSection').style.display = 'none';
        document.getElementById('resultsSection').style.display = 'block';
        showStatus('Analysis completed successfully!', 'success');
    }, 1000);
}

// Image processing
async function processImage(file) {
    updateProgress(10, 'Loading image...');
    
    const canvas = document.getElementById('drawingCanvas');
    const context = canvas.getContext('2d');
    
    // Create image element
    const img = new Image();
    
    return new Promise((resolve, reject) => {
        img.onload = async function() {
            updateProgress(30, 'Rendering image...');
            
            // Set canvas size to match image
            const maxWidth = 800;
            const maxHeight = 600;
            let { width, height } = img;
            
            // Scale image if too large
            if (width > maxWidth || height > maxHeight) {
                const scale = Math.min(maxWidth / width, maxHeight / height);
                width *= scale;
                height *= scale;
            }
            
            canvas.width = width;
            canvas.height = height;
            
            // Draw image on canvas
            context.drawImage(img, 0, 0, width, height);
            currentPdfCanvas = canvas;
            
            updateProgress(60, 'Analyzing image for measurements...');
            
            // Convert canvas to image data for OCR
            const imageData = canvas.toDataURL('image/png');
            
            updateProgress(80, 'Extracting text and measurements...');
            
            // Perform OCR
            await performOCR(imageData);
            
            updateProgress(100, 'Analysis complete!');
            
            setTimeout(() => {
                document.getElementById('processingSection').style.display = 'none';
                document.getElementById('resultsSection').style.display = 'block';
                showStatus('Image analysis completed successfully!', 'success');
            }, 1000);
            
            resolve();
        };
        
        img.onerror = function() {
            reject(new Error('Failed to load image'));
        };
        
        // Convert file to data URL
        const reader = new FileReader();
        reader.onload = function(e) {
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

// OCR processing
async function performOCR(imageData) {
    try {
        showStatus('Performing OCR text recognition...', 'info');
        
        const { data: { text, confidence } } = await Tesseract.recognize(
            imageData,
            'eng',
            {
                logger: m => {
                    if (m.status === 'recognizing text') {
                        updateProgress(80 + (m.progress * 15), `OCR Progress: ${Math.round(m.progress * 100)}%`);
                    }
                },
                tessedit_char_whitelist: '0123456789.,xX×∅ØRDmmcminftMCMINFT°deg ',
                tessedit_pageseg_mode: Tesseract.PSM.AUTO
            }
        );
        
        console.log('OCR Text:', text);
        console.log('OCR Confidence:', confidence);
        
        if (confidence < 30) {
            showStatus('Warning: Low OCR confidence. Results may be inaccurate. Try uploading a clearer image.', 'error');
        }
        
        // Extract measurements from recognized text
        extractMeasurements(text);
        
    } catch (error) {
        console.error('OCR Error:', error);
        showStatus('OCR failed. Please try with a clearer image or different format.', 'error');
        extractedMeasurements = [];
        displayMeasurements();
    }
}

// Utility functions
function updateProgress(percentage, status) {
    document.getElementById('progressFill').style.width = percentage + '%';
    document.getElementById('processingStatus').textContent = status;
}

function showStatus(message, type) {
    const statusDiv = document.getElementById('statusMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `status-message status-${type}`;
    messageDiv.textContent = message;
    
    statusDiv.appendChild(messageDiv);
    
    setTimeout(() => {
        messageDiv.remove();
    }, 5000);
}