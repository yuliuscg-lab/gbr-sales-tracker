import * as pdfjsLib from 'pdfjs-dist';
import type { jsPDF } from 'jspdf';

// Konfigurasi path worker PDF.js (menggunakan CDN resmi versi yang terpasang)
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

/**
 * Mengonversi seluruh halaman dokumen jsPDF menjadi satu file gambar JPG beresolusi tinggi
 */
export const downloadPdfAsJpg = async (doc: jsPDF, fileName: string) => {
    try {
        // 1. Ekstrak data biner ArrayBuffer dari jsPDF
        const pdfData = doc.output('arraybuffer');

        // 2. Muat dokumen melalui PDF.js
        const loadingTask = pdfjsLib.getDocument({ data: pdfData });
        const pdf = await loadingTask.promise;

        // 3. Ambil seluruh halaman dan hitung total ukuran canvas
        const pages = [];
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
            pages.push(await pdf.getPage(pageNum));
        }

        // Skala 2.5 agar teks dan angka tajam saat dizoom di WhatsApp,
        // namun dibatasi agar total tinggi canvas tetap aman di semua browser
        const MAX_CANVAS_HEIGHT = 14000;
        const baseViewports = pages.map((p) => p.getViewport({ scale: 1 }));
        const totalBaseHeight = baseViewports.reduce(
            (sum, vp) => sum + vp.height,
            0
        );
        const scale = Math.min(2.5, MAX_CANVAS_HEIGHT / Math.max(1, totalBaseHeight));

        const scaledViewports = pages.map((p) => p.getViewport({ scale }));
        const canvasWidth = Math.ceil(
            Math.max(...scaledViewports.map((vp) => vp.width))
        );
        const canvasHeight = Math.ceil(
            scaledViewports.reduce((sum, vp) => sum + vp.height, 0)
        );

        // 4. Siapkan Canvas gabungan di memori
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        if (!context) {
            throw new Error('Gagal menginisialisasi canvas context');
        }

        // Beri latar belakang putih pekat sebelum render
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        // 5. Render setiap halaman PDF secara berurutan ke bawah
        let currentY = 0;
        for (let i = 0; i < pages.length; i++) {
            const page = pages[i];
            const viewport = scaledViewports[i];

            const pageCanvas = document.createElement('canvas');
            const pageContext = pageCanvas.getContext('2d');
            pageCanvas.width = Math.ceil(viewport.width);
            pageCanvas.height = Math.ceil(viewport.height);

            if (!pageContext) {
                throw new Error('Gagal menginisialisasi page canvas context');
            }

            pageContext.fillStyle = '#ffffff';
            pageContext.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

            await page.render({
                canvasContext: pageContext,
                canvas: pageCanvas,
                viewport,
            }).promise;

            context.drawImage(pageCanvas, 0, currentY);
            currentY += pageCanvas.height;
        }

        // 6. Konversi canvas ke format JPEG (kualitas 0.92)
        const jpgUrl = canvas.toDataURL('image/jpeg', 0.92);

        // 7. Unduh otomatis
        const downloadLink = document.createElement('a');
        downloadLink.href = jpgUrl;
        downloadLink.download = `${fileName}.jpg`;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
    } catch (error) {
        console.error('Gagal mengonversi PDF ke JPG:', error);
        alert('Terjadi kesalahan saat memproses gambar JPG');
    }
};
