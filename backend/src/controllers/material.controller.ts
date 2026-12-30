import { Request, Response } from 'express';
import { materialService } from '../services/material.service';
import { success } from '../utils/response';

export class MaterialController {
    async getAll(req: Request, res: Response) {
        const search = req.query.search as string | undefined;
        const materials = await materialService.getAllMaterials(search);
        return success(res, 200, 'Berhasil mengambil data material', materials);
    }

    async getById(req: Request, res: Response) {
        const { id } = req.params;
        const material = await materialService.getMaterialById(id.toString());
        return success(
            res,
            200,
            'Berhasil mengambil detail material',
            material
        );
    }

    async create(req: Request, res: Response) {
        const {
            name,
            purchaseUnit,
            productionUnit,
            conversionQty,
            lastBuyPrice,
            lastBuyDate,
        } = req.body;
        const created = await materialService.createMaterial({
            name,
            purchaseUnit,
            productionUnit,
            conversionQty,
            lastBuyPrice,
            lastBuyDate,
        });
        return success(res, 201, 'Material berhasil ditambahkan', created);
    }

    async update(req: Request, res: Response) {
        const { id } = req.params;
        const {
            name,
            purchaseUnit,
            productionUnit,
            conversionQty,
            lastBuyPrice,
            lastBuyDate,
        } = req.body;
        const updated = await materialService.updateMaterial(id.toString(), {
            name,
            purchaseUnit,
            productionUnit,
            conversionQty,
            lastBuyPrice,
            lastBuyDate,
        });
        return success(res, 200, 'Material berhasil diperbarui', updated);
    }

    async bulkUpdatePrices(req: Request, res: Response) {
        const { items } = req.body;
        const updated = await materialService.bulkUpdatePrices(items);
        return success(res, 200, 'Harga material berhasil diperbarui', updated);
    }

    async delete(req: Request, res: Response) {
        const { id } = req.params;
        await materialService.deleteMaterial(id.toString());
        return success(res, 200, 'Material berhasil dihapus');
    }
}

export const materialController = new MaterialController();
