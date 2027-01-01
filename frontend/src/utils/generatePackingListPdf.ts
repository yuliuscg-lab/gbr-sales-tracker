import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { OrderRecord } from '../api/order';

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
};

export const downloadPackingListPdf = (order: OrderRecord) => {
    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const rightMargin = 14;
    const rightEdgeX = pageWidth - rightMargin;

    // Header Kartu Produksi
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('PACKING LIST', 14, 18);

    // Garis Pemisah
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, 22, rightEdgeX, 22);

    // Informasi Customer & Order
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(9);

    let customerNameY = 33;
    // Kolom Kiri: Informasi Customer
    doc.setFont('helvetica', 'bold');
    doc.text('Customer:', 14, 28);
    doc.setFont('helvetica', 'normal');
    doc.text(order.customer?.name!, 14, customerNameY);
    if (order.customer?.city) {
        doc.text(order.customer.city, 14, customerNameY + 5);
        customerNameY += 5;
    }

    // Kolom Kanan: Detail Order
    const rightColX = 125;
    doc.text(`No. Order        : ${order.orderNo}`, rightColX, 28);
    doc.text(`Tgl Pesanan    : ${formatDate(order.createdAt)}`, rightColX, 33);
    doc.text(`Target Kirim     : ${formatDate(order.deliveryDate)}`, rightColX, 38);


    // Tabel Barang (Hanya item dan qty/satuan)
    const tableRows = (order.items || []).map((item, index) => [
        index + 1,
        (item as any).productName || item.name || 'Produk',
        `${item.quantity}`,
        `${(item as any).unitName || 'Pcs'}`,
    ]);

    autoTable(doc, {
        startY: 43,
        margin: { top: 12, bottom: 12, left: 14, right: 14 },
        head: [['No', 'Nama Item / Produk', 'Jumlah', 'Satuan']],
        body: tableRows,
        theme: 'grid',
        headStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontSize: 8.5,
            fontStyle: 'bold',
            halign: 'center',
            cellPadding: { top: 1.8, right: 2.5, bottom: 1.8, left: 2.5 },
            lineWidth: 0.1,
            lineColor: [0, 0, 0],
        },
        styles: {
            fontSize: 8.5,
            cellPadding: { top: 1.4, right: 2.5, bottom: 1.4, left: 2.5 },
            lineWidth: 0.1,
            lineColor: [0, 0, 0],
        },
        columnStyles: {
            0: { halign: 'center', cellWidth: 12 },
            2: { halign: 'center', cellWidth: 25 },
            3: { halign: 'center', cellWidth: 25 },
        },
    });


    doc.save(`Packing_List_${order.orderNo}_${order.customer?.name}.pdf`);
};
