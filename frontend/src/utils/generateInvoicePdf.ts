import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { OrderRecord } from '../api/order';
import { downloadPdfAsJpg } from './pdfToJpg';

const formatRupiah = (val: number | string) =>
    `Rp ${Number(val || 0).toLocaleString('id-ID')}`;

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
};

const loadImage = (url: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => resolve(img);
        img.onerror = (err) => reject(err);
        img.src = url;
    });
};

//Watermark
const renderWatermark = (doc: jsPDF, text: string) => {
    // Simpan konfigurasi grafis saat ini
    doc.saveGraphicsState();

    // Set transparansi (0.0 transparan penuh s/d 1.0 pekat)
    // 0.12 s/d 0.15 sangat pas: terbaca jelas namun teks tabel di bawahnya tetap terlihat
    doc.setGState(new (doc as any).GState({ opacity: 0.14 }));

    // Konfigurasi font & warna cap/watermark (merah / emerald lembut)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(60);
    doc.setTextColor(16, 185, 129); // Merah (#dc2626) atau ganti [16, 185, 129] untuk warna emerald

    // Ambil titik tengah halaman A4 (lebar 210mm, tinggi 297mm)
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const centerX = pageWidth / 2;
    const centerY = pageHeight / 2;

    // Cetak teks miring 35 derajat tepat di tengah
    doc.text(text, centerX, centerY, {
        align: 'center',
        angle: 35,
    });

    // Kembalikan konfigurasi grafis ke normal agar tidak mempengaruhi elemen lain
    doc.restoreGraphicsState();
};

const loadInvoiceLogo = async (): Promise<HTMLImageElement | null> => {
    try {
        // Path sesuai letak file logo Anda (misal di folder public/logo-gbr.png)
        return await loadImage('src/assets/logo-gbr.png');
    } catch (error) {
        console.warn(
            'Gagal memuat logo untuk PDF, invoice tetap dicetak tanpa logo:',
            error
        );
        return null;
    }
};

const renderInvoiceContent = (
    doc: jsPDF,
    order: OrderRecord,
    logoImg: HTMLImageElement | null,
    allowPageBreak = true
): number => {
    const remaining = Math.max(0, order.totalAmount - (order.paidAmount || 0));

    if (logoImg) {
        /**
         * doc.addImage(image, format, x, y, width, height)
         * Format: 'PNG' / 'JPEG' / 'WEBP'
         * Unit ukuran: mm (sesuai konfigurasi doc jsPDF)
         */
        doc.addImage(logoImg, 'PNG', 175, 10, 16, 16);
    }

    // Header Toko
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('FAKTUR PENJUALAN', 14, 22);

    // Garis Pemisah
    doc.setDrawColor(220);
    doc.setLineWidth(0.5);
    doc.line(14, 28, 196, 28);

    // Informasi Order & Pelanggan
    doc.setTextColor(50);
    doc.setFontSize(10);

    // Kolom Kiri: Pelanggan
    doc.setFont('helvetica', 'bold');
    doc.text('Kepada:', 14, 35);
    doc.setFont('helvetica', 'normal');
    doc.text(order.customer?.name || '-', 14, 40);
    if (order.customer?.phone) {
        doc.text(`Telp: ${order.customer.phone}`, 14, 45);
    }

    // Kolom Kanan: Detail Dokumen
    doc.text(`No. Pesanan     : ${order.orderNo}`, 125, 35);
    doc.text(`Tgl. Pesanan     : ${formatDate(order.createdAt)}`, 125, 40);
    doc.text(`Jatuh Tempo     : ${formatDate(order.dueDate)}`, 125, 45);

    // Tabel Barang Pesanan
    const tableRows = (order.items || []).map((item, index) => [
        index + 1,
        item.name,
        `${item.quantity}`,
        ` ${item.unitName}`,
        formatRupiah(item.unitPrice),
        formatRupiah(item.unitPrice * item.quantity),
    ]);

    autoTable(doc, {
        startY: 55,
        head: [
            [
                'No',
                'Deskripsi Barang',
                'Qty.',
                'Satuan',
                'Harga Satuan',
                'Subtotal',
            ],
        ],
        body: tableRows,
        theme: 'grid',
        headStyles: {
            fillColor: [30, 41, 59],
            textColor: [255, 255, 255],
            fontSize: 9,
            fontStyle: 'bold',
            halign: 'center',
        },
        styles: {
            fontSize: 9,
            cellPadding: 3,
        },
        columnStyles: {
            0: { halign: 'center', cellWidth: 12 },
            2: { halign: 'center', cellWidth: 18 },
            3: { halign: 'left', cellWidth: 25 },
            4: { halign: 'right', cellWidth: 35 },
            5: { halign: 'right', cellWidth: 35 },
        },
    });

    let totalAmountItems = 0;
    order.items?.forEach((item) => {
        totalAmountItems += item.quantity * item.unitPrice;
    });

    // Ambil posisi Y akhir tabel barang
    const finalY =
        (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
            ?.finalY ?? 80;

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const bottomMargin = 14;

    // Hitung kebutuhan tinggi bagian ringkasan + catatan + petunjuk pembayaran
    doc.setFontSize(9);
    const noteLines = order.notes
        ? (doc.splitTextToSize(`Catatan: ${order.notes}`, 95) as string[])
        : [];
    const noteHeight = noteLines.length > 0 ? noteLines.length * 4.5 + 3 : 0;
    const requiredFooterHeight = Math.max(38, noteHeight + 36);

    let summaryStartY = finalY + 8;
    if (
        allowPageBreak &&
        summaryStartY + requiredFooterHeight > pageHeight - bottomMargin
    ) {
        doc.addPage();
        summaryStartY = 20;
    }

    // Ringkasan Finansial di Bawah Tabel
    const summaryLabelX = 130;
    const summaryColonX = 160;
    let rightY = summaryStartY;
    const rightMargin = 14;
    const rightEdgeX = pageWidth - rightMargin - 3;
    doc.setFontSize(9);
    doc.setTextColor(50);

    const renderSummaryRow = (
        label: string,
        valueStr: string,
        isBold = false
    ) => {
        doc.setFont('helvetica', isBold ? 'bold' : 'normal');
        doc.text(label, summaryLabelX, rightY);
        doc.text(':', summaryColonX, rightY);
        // align: 'right' meratakan teks ke batas kanan tabel (196mm)
        doc.text(valueStr, rightEdgeX, rightY, { align: 'right' });
        rightY += 5;
    };

    renderSummaryRow('Jumlah', formatRupiah(totalAmountItems));
    renderSummaryRow('Ongkos Kirim', formatRupiah(order.deliveryFee || 0));
    renderSummaryRow('Total Tagihan', formatRupiah(order.totalAmount), true);
    renderSummaryRow('Jumlah Terbayar', formatRupiah(order.paidAmount || 0));
    doc.setDrawColor(0);
    doc.line(summaryLabelX, rightY - 1, rightEdgeX, rightY - 1);
    rightY += 5;

    renderSummaryRow('Sisa Tagihan', formatRupiah(remaining), true);

    let leftY = summaryStartY;

    // Catatan Khusus Pesanan (jika ada)
    if (noteLines.length > 0) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        doc.text(noteLines, 14, leftY);
        leftY += noteHeight;
    }

    const boxX = 14;
    const boxY = leftY;
    const boxWidth = 95;
    const boxHeight = 22;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(100);
    doc.setLineWidth(0.4);
    doc.roundedRect(boxX, boxY, boxWidth, boxHeight, 2, 2, 'FD');

    // Judul Petunjuk Pembayaran
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('Petunjuk Pembayaran:', boxX + 3.5, boxY + 7.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
        'Pembayaran dapat ditransfer melalui rekening : ',
        boxX + 3.5,
        boxY + 12.5
    );
    doc.text('Bank BCA : 8480163720 a/n ELVINA', boxX + 3.5, boxY + 17.5);

    const footerNoteY = boxY + boxHeight + 6;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
        '** Faktur Penjualan bukan merupakan bukti pembayaran **',
        14,
        footerNoteY
    );

    if (order.status === 'PAID') {
        const totalPages = doc.getNumberOfPages();
        for (let p = 1; p <= totalPages; p++) {
            doc.setPage(p);
            renderWatermark(doc, '[ L U N A S ]');
        }
    }

    return Math.max(rightY, footerNoteY) + bottomMargin;
};

export const generateInvoiceDocument = async (
    order: OrderRecord,
    options?: { continuousPage?: boolean }
) => {
    const logoImg = await loadInvoiceLogo();

    if (options?.continuousPage) {
        // Pass 1: ukur total tinggi konten pada 1 halaman panjang tanpa terpotong page-break
        const estimatedHeight = Math.max(
            297,
            220 + (order.items?.length || 0) * 30
        );
        const measureDoc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: [210, estimatedHeight],
        });
        const contentBottomY = renderInvoiceContent(
            measureDoc,
            order,
            logoImg,
            false
        );
        const finalHeight = Math.max(297, Math.ceil(contentBottomY));

        // Pass 2: render ulang dengan tinggi halaman yang pas (minimal setinggi A4)
        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: finalHeight <= 297 ? 'a4' : [210, finalHeight],
        });
        renderInvoiceContent(doc, order, logoImg, false);
        return doc;
    }

    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
    });
    renderInvoiceContent(doc, order, logoImg);
    return doc;
};

// Handler Download PDF
export const downloadInvoicePdf = async (order: OrderRecord) => {
    const doc = await generateInvoiceDocument(order);
    doc.save(`Invoice_${order.orderNo}_${order.customer?.name}.pdf`);
};

// Handler Download Gambar JPG (1 halaman panjang utuh agar tidak terpotong)
export const downloadInvoiceJpg = async (order: OrderRecord) => {
    const doc = await generateInvoiceDocument(order, { continuousPage: true });
    await downloadPdfAsJpg(doc, `Invoice_${order.orderNo}_${order.customer?.name}`);
};
