import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ImageUpload } from '@/components/shared/file-upload';
import { FieldRow, FormSection, MoneyField, SelectField, TextField } from '@/components/shared/form-fields';
import { FormSheet } from '@/components/shared/form-sheet';
import { Form } from '@/components/ui/form';
import { toastError, applyServerErrors } from '@/lib/api/errors';
import { getRegion } from '@/lib/region';
import { optionalText, quantityString, requiredText } from '@/lib/validation';
import { categoriesApi, productsApi, type Product } from '@redux/features/catalog';

const SIZE_UNITS = ['g', 'kg', 'mg', 'ml', 'l', 'pcs', 'tablets', 'capsules', 'sachets'] as const;

export const SIZE_UNIT_LABELS: Record<(typeof SIZE_UNITS)[number], string> = {
  g: 'Gram (g)',
  kg: 'Kilogram (kg)',
  mg: 'Milligram (mg)',
  ml: 'Millilitre (ml)',
  l: 'Litre (l)',
  pcs: 'Pieces',
  tablets: 'Tablets',
  capsules: 'Capsules',
  sachets: 'Sachets',
};

const optionalQuantity = z
  .string()
  .trim()
  .regex(/^(\d{1,10}(\.\d{1,3})?)?$/, 'Use a number with up to 3 decimals');

const schema = z.object({
  name: requiredText(200, 'Name'),
  categoryId: z.string().min(1, 'Choose a category'),
  sku: optionalText(60),
  batchNo: optionalText(100),
  sizeGrams: optionalQuantity,
  sizeUnit: z.enum(SIZE_UNITS),
  unit: requiredText(30, 'Unit'),
  lowStockThreshold: quantityString('Low stock threshold'),
  salePrice: z
    .string()
    .trim()
    .regex(/^(\d{1,10}(\.\d{1,2})?)?$/, 'Use a number with up to 2 decimals'),
  status: z.enum(['active', 'inactive']),
});

type Values = z.input<typeof schema>;

interface ProductFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product | null;
  onSaved?: (product: Product) => void;
}

export function ProductFormSheet({ open, onOpenChange, product, onSaved }: ProductFormSheetProps) {
  const [save, saveState] = productsApi.useSave();
  const [upload, uploadState] = productsApi.useUploadImage();
  const categories = categoriesApi.useOptions({}, open);
  const [pendingImage, setPendingImage] = useState<File | null>(null);

  const form = useForm<Values, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    values: {
      name: product?.name ?? '',
      categoryId: product?.categoryId ?? '',
      sku: product?.sku ?? null,
      batchNo: product?.batchNo ?? null,
      sizeGrams: product?.sizeGrams ?? '',
      sizeUnit: product?.sizeUnit ?? 'g',
      unit: getRegion().clinic ? (product?.unit ?? 'pcs') : 'pcs',
      lowStockThreshold: product?.lowStockThreshold ?? '10',
      salePrice: product?.salePrice ?? '',
      status: (product?.status as 'active' | 'inactive') ?? 'active',
    },
  });

  const submit = form.handleSubmit((values) => {
    const { sizeGrams, salePrice, ...rest } = values;
    const body = {
      ...rest,
      ...(sizeGrams ? { sizeGrams } : {}),
      ...(salePrice ? { salePrice } : {}),
    };
    void save({ id: product?.id, body: body as never })
      .unwrap()
      .then(async ({ data }) => {
        if (!product && pendingImage)
          await upload({ id: data.id, file: pendingImage }).unwrap().catch(toastError);
        toast.success(product ? 'Product updated' : 'Product created');
        setPendingImage(null);
        onOpenChange(false);
        onSaved?.(data);
      })
      .catch((error) => applyServerErrors(form, error));
  });

  return (
    <Form {...form}>
      <FormSheet
        open={open}
        onOpenChange={onOpenChange}
        title={product ? 'Edit product' : 'New product'}
        description="The sale price is taken from the latest purchase entry unless you set it here."
        onSubmit={submit}
        submitting={saveState.isLoading || uploadState.isLoading}
        submitLabel={product ? 'Save changes' : 'Create product'}
        size="lg"
      >
        <FormSection title="Product">
          <TextField control={form.control} name="name" label="Name" placeholder="Vitamin C Serum" required />
          <FieldRow>
            <SelectField
              control={form.control}
              name="categoryId"
              label="Category"
              required
              placeholder={categories.isLoading ? 'Loading…' : 'Choose a category'}
              options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
            />
            <SelectField
              control={form.control}
              name="status"
              label="Status"
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
          </FieldRow>
          <FieldRow>
            <TextField
              control={form.control}
              name="sku"
              label="SKU"
              description="Optional, unique in this branch."
            />
            {getRegion().clinic ? (
              <TextField control={form.control} name="unit" label="Unit" placeholder="pcs" required />
            ) : null}
          </FieldRow>
          <FieldRow>
            <MoneyField
              control={form.control}
              name="sizeGrams"
              label="Size"
              prefix=""
              decimals={3}
              placeholder="0"
            />
            <SelectField
              control={form.control}
              name="sizeUnit"
              label="Size unit"
              options={SIZE_UNITS.map((value) => ({ value, label: SIZE_UNIT_LABELS[value] }))}
            />
          </FieldRow>
          <FieldRow>
            <MoneyField control={form.control} name="salePrice" label="Sale price" />
            <MoneyField
              control={form.control}
              name="lowStockThreshold"
              label="Low stock alert at"
              prefix=""
              decimals={3}
              required
            />
          </FieldRow>
        </FormSection>

        <FormSection title="Image">
          {product ? (
            <ImageUpload
              value={product.imageUrl}
              onUpload={(file) => upload({ id: product.id, file }).unwrap()}
            />
          ) : (
            <ImageUpload value={null} onUpload={async (file) => setPendingImage(file)} />
          )}
        </FormSection>
      </FormSheet>
    </Form>
  );
}
