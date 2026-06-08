import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { useCreateCategory, getListCategoriesQueryKey } from "@workspace/api-client-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Loader2, Wand2, ImagePlus, ShoppingBag, Package2, Wrench, Wheat, X, Plus, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export const productSchema = z.object({
  name: z.string().min(1, "Product name is required"),
  sku: z.string().min(1, "SKU / Barcode is required"),
  description: z.string().optional(),
  categoryId: z.string().min(1, "Category is required").refine(v => v !== "none", "Category is required"),
  brand: z.string().min(1, "Brand is required"),
  price: z.coerce.number().min(0, "Selling price is required"),
  costPrice: z.coerce.number().min(0),
  stock: z.coerce.number().int().min(0),
  reorderLevel: z.coerce.number().int().min(0),
  unit: z.string().optional(),
});

export type ProductFormValues = z.infer<typeof productSchema>;

export const PRODUCT_FORM_DEFAULTS: ProductFormValues = {
  name: "",
  sku: "",
  description: "",
  categoryId: "",
  brand: "",
  price: 0,
  costPrice: 0,
  stock: 0,
  reorderLevel: 5,
  unit: "piece",
};

const PRODUCT_TYPES = [
  { value: "single", label: "Single Item", desc: "Standard item sold as-is", icon: ShoppingBag },
  { value: "variable", label: "Variable Item", desc: "Has sizes/colors/variants", icon: Package2 },
  { value: "service", label: "Service", desc: "Non-physical / labour / digital", icon: Wrench },
  { value: "material", label: "Raw Material", desc: "Ingredient or production input", icon: Wheat },
];

const UNITS = ["piece", "pair", "set", "pack", "box", "carton", "bag", "bottle", "litre", "kg", "gram", "metre", "yard"];

function SectionHeader({ number, title }: { number: number; title: string }) {
  return (
    <div className="flex items-center gap-3 pb-2 border-b">
      <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold flex-shrink-0">
        {number}
      </div>
      <h3 className="font-semibold text-base">{title}</h3>
    </div>
  );
}

function FieldHint({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-muted-foreground mt-1">{children}</p>;
}

function generateSKU() {
  const ts = Date.now().toString().slice(-7);
  const rand = Math.floor(Math.random() * 100000).toString().padStart(5, "0");
  return `${ts}${rand}`;
}

interface ProductFormProps {
  defaultValues?: ProductFormValues;
  categories?: { id: number; name: string }[];
  brands?: string[];
  onSubmit: (data: ProductFormValues, addAnother: boolean) => void;
  onCancel: () => void;
  isPending: boolean;
  isEdit?: boolean;
}

export function ProductForm({ defaultValues, categories, brands = [], onSubmit, onCancel, isPending, isEdit = false }: ProductFormProps) {
  const queryClient = useQueryClient();
  const createCategory = useCreateCategory();

  const [productType, setProductType] = useState("single");
  const [addAnother, setAddAnother] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: defaultValues ?? PRODUCT_FORM_DEFAULTS,
  });

  useEffect(() => {
    if (defaultValues) form.reset(defaultValues);
  }, [defaultValues]);

  const watchedValues = useWatch({ control: form.control });
  const costPrice = Number(watchedValues.costPrice) || 0;
  const sellingPrice = Number(watchedValues.price) || 0;

  const [margin, setMargin] = useState<string>("");

  const computedMargin = useMemo(() => {
    if (!costPrice || !sellingPrice) return null;
    return (((sellingPrice - costPrice) / costPrice) * 100).toFixed(1);
  }, [costPrice, sellingPrice]);

  const applyMargin = () => {
    const m = parseFloat(margin);
    if (!isNaN(m) && costPrice > 0) {
      const newPrice = costPrice * (1 + m / 100);
      form.setValue("price", parseFloat(newPrice.toFixed(2)));
    }
  };

  const requiredFields: (keyof ProductFormValues)[] = ["name", "sku", "price", "brand", "categoryId"];
  const filledRequired = requiredFields.filter(f => {
    const v = watchedValues[f];
    return v !== undefined && v !== null && v !== "" && v !== "none" && Number(v) >= 0 && !(f === "price" && Number(v) === 0);
  }).length;
  const optionalFields: (keyof ProductFormValues)[] = ["costPrice", "stock", "reorderLevel", "unit", "description"];
  const filledOptional = optionalFields.filter(f => {
    const v = watchedValues[f];
    return v !== undefined && v !== null && v !== "" && Number(v) > 0;
  }).length;
  const totalFilled = filledRequired + Math.min(filledOptional, 3);
  const progress = Math.round((totalFilled / (requiredFields.length + 3)) * 100);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    setSavingCategory(true);
    try {
      const created = await createCategory.mutateAsync({ data: { name } });
      queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
      form.setValue("categoryId", String(created.id), { shouldValidate: true });
      setNewCategoryName("");
      setShowNewCategory(false);
    } finally {
      setSavingCategory(false);
    }
  };

  const handleSubmit = (data: ProductFormValues) => {
    onSubmit(data, addAnother);
    if (addAnother) {
      form.reset(PRODUCT_FORM_DEFAULTS);
      setMargin("");
      setImagePreview(null);
      setProductType("single");
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col h-full">
        {/* Progress bar */}
        <div className="px-6 py-3 border-b bg-muted/30 flex-shrink-0">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
            <span>Form Progress</span>
            <span className="font-semibold text-foreground">{progress}% Complete</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-8">
          {/* Tip banner */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-start gap-3">
            <span className="text-xl flex-shrink-0">🛒</span>
            <div>
              <p className="text-sm font-semibold text-emerald-900">Stock your virtual shelves</p>
              <p className="text-xs text-emerald-700 mt-0.5">
                Fill in the details exactly how you want your cashiers to see them. Fields marked <span className="text-destructive font-bold">*</span> are required — everything else is optional.
              </p>
            </div>
          </div>

          {/* Section 1 — Product Type */}
          {!isEdit && (
            <div className="space-y-4">
              <SectionHeader number={1} title="Product Type" />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {PRODUCT_TYPES.map(({ value, label, desc, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setProductType(value)}
                    className={cn(
                      "flex flex-col items-start gap-1.5 rounded-xl border-2 p-3 text-left transition-all",
                      productType === value
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-border hover:border-primary/40 hover:bg-muted/40"
                    )}
                  >
                    <Icon className={cn("w-4 h-4", productType === value ? "text-primary" : "text-muted-foreground")} />
                    <span className={cn("text-xs font-semibold leading-tight", productType === value ? "text-primary" : "text-foreground")}>{label}</span>
                    <span className="text-[10px] text-muted-foreground leading-tight">{desc}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Section 2 — Basic Details */}
          <div className="space-y-5">
            <SectionHeader number={isEdit ? 1 : 2} title="Basic Details" />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {/* Image upload */}
              <div className="sm:col-span-1">
                <label className="block text-sm font-medium mb-2">Product Image <span className="text-muted-foreground font-normal">(Optional)</span></label>
                <label className="flex flex-col items-center justify-center w-full aspect-square rounded-xl border-2 border-dashed border-border cursor-pointer hover:bg-muted/30 transition-colors overflow-hidden relative">
                  {imagePreview ? (
                    <>
                      <img src={imagePreview} className="w-full h-full object-cover" alt="preview" />
                      <button
                        type="button"
                        onClick={e => { e.preventDefault(); setImagePreview(null); }}
                        className="absolute top-2 right-2 bg-background/80 rounded-full p-1 border"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-8 h-8 text-muted-foreground mb-2" />
                      <span className="text-sm text-muted-foreground">Upload photo</span>
                    </>
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                </label>
                <FieldHint>A clear photo helps cashiers identify items quickly at the POS.</FieldHint>
              </div>

              {/* Right fields */}
              <div className="sm:col-span-2 space-y-4">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="after:content-['*'] after:text-destructive after:ml-0.5">Product Name</FormLabel>
                    <FormControl><Input placeholder="e.g., Coca-Cola 50cl, Samsung Galaxy S24" {...field} /></FormControl>
                    <FieldHint>Use the full product name as it will appear on receipts and the POS screen.</FieldHint>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="categoryId" render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel className="after:content-['*'] after:text-destructive after:ml-0.5">Category</FormLabel>
                      <button
                        type="button"
                        onClick={() => { setShowNewCategory(v => !v); setNewCategoryName(""); }}
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        {showNewCategory ? "Cancel" : "New category"}
                      </button>
                    </div>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger></FormControl>
                      <SelectContent className="max-h-[220px] overflow-y-auto">
                        {categories?.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {showNewCategory && (
                      <div className="flex gap-2 mt-1">
                        <Input
                          autoFocus
                          placeholder="Category name, e.g. Beverages"
                          value={newCategoryName}
                          onChange={e => setNewCategoryName(e.target.value)}
                          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddCategory(); } }}
                          className="h-8 text-sm"
                        />
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 gap-1 shrink-0"
                          disabled={!newCategoryName.trim() || savingCategory}
                          onClick={handleAddCategory}
                        >
                          {savingCategory ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          Add
                        </Button>
                      </div>
                    )}
                    <FieldHint>Which aisle or group does this product belong to? (e.g., Drinks, Electronics)</FieldHint>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="brand" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="after:content-['*'] after:text-destructive after:ml-0.5">Brand</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          {...field}
                          list="brand-suggestions"
                          placeholder="e.g., Nike, Samsung, Dangote"
                        />
                        {brands.length > 0 && (
                          <datalist id="brand-suggestions">
                            {brands.map(b => <option key={b} value={b} />)}
                          </datalist>
                        )}
                      </div>
                    </FormControl>
                    <FieldHint>Type an existing brand to select it, or type any new brand name — it will be saved automatically when you save the product.</FieldHint>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </div>

            {/* SKU row */}
            <FormField control={form.control} name="sku" render={({ field }) => (
              <FormItem>
                <FormLabel className="after:content-['*'] after:text-destructive after:ml-0.5">Barcode / Item Code (SKU)</FormLabel>
                <div className="flex gap-2">
                  <FormControl><Input placeholder="Scan barcode or type SKU..." {...field} className="font-mono" /></FormControl>
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-1.5 shrink-0"
                    onClick={() => form.setValue("sku", generateSKU())}
                  >
                    <Wand2 className="w-3.5 h-3.5" /> Generate
                  </Button>
                </div>
                <FieldHint>Scan the physical barcode with your scanner, or click Generate to auto-create a unique tracking code.</FieldHint>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem>
                <FormLabel>Description <span className="text-muted-foreground font-normal">(Optional)</span></FormLabel>
                <FormControl><Textarea placeholder="Brief description of this product..." rows={2} {...field} /></FormControl>
                <FieldHint>Extra details visible to staff — not shown on receipts.</FieldHint>
                <FormMessage />
              </FormItem>
            )} />
          </div>

          {/* Section 3 — Units & Measurements */}
          <div className="space-y-4">
            <SectionHeader number={isEdit ? 2 : 3} title="Units & Measurements" />
            <FormField control={form.control} name="unit" render={({ field }) => (
              <FormItem>
                <FormLabel>Unit of Measurement</FormLabel>
                <div className="flex gap-2">
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger className="flex-1"><SelectValue placeholder="Select unit" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {UNITS.map(u => <SelectItem key={u} value={u}>{u.charAt(0).toUpperCase() + u.slice(1)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="Custom unit..."
                    className="flex-1"
                    value={field.value ?? ""}
                    onChange={e => field.onChange(e.target.value)}
                  />
                </div>
                <FieldHint>How is this item usually sold? (e.g., Piece, Carton, Litre, Kg)</FieldHint>
                <FormMessage />
              </FormItem>
            )} />
          </div>

          {/* Section 4 — Inventory */}
          <div className="space-y-4">
            <SectionHeader number={isEdit ? 3 : 4} title="Inventory" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="stock" render={({ field }) => (
                <FormItem>
                  <FormLabel className="after:content-['*'] after:text-destructive after:ml-0.5">Current Stock on Hand</FormLabel>
                  <FormControl><Input type="number" min={0} placeholder="e.g., 50" {...field} /></FormControl>
                  <FieldHint>How many units do you have right now? Enter 0 if none.</FieldHint>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="reorderLevel" render={({ field }) => (
                <FormItem>
                  <FormLabel>Low Stock Alert Quantity</FormLabel>
                  <FormControl><Input type="number" min={0} placeholder="e.g., 5" {...field} /></FormControl>
                  <FieldHint>RetailPulse will flag this item as low stock when it drops to this number.</FieldHint>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </div>

          {/* Section 5 — Pricing */}
          <div className="space-y-4">
            <SectionHeader number={isEdit ? 4 : 5} title="Pricing" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="costPrice" render={({ field }) => (
                <FormItem>
                  <FormLabel>Purchase / Cost Price</FormLabel>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">₦</span>
                    <FormControl><Input type="number" step="0.01" min={0} placeholder="0.00" className="pl-7" {...field} /></FormControl>
                  </div>
                  <FieldHint>How much did you pay/buy this item for? Used to calculate profit.</FieldHint>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Profit margin helper */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Desired Profit Margin <span className="text-muted-foreground font-normal">(Optional)</span></label>
                <div className="flex gap-2 items-center">
                  <div className="relative flex-1">
                    <Input
                      type="number"
                      min={0}
                      placeholder="e.g., 30"
                      value={margin}
                      onChange={e => setMargin(e.target.value)}
                      className="pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={applyMargin} disabled={!costPrice || !margin}>
                    Apply
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Enter a margin % and click Apply to auto-fill the selling price.
                  {computedMargin !== null && <span className="text-emerald-600 font-medium ml-1">Current margin: {computedMargin}%</span>}
                </p>
              </div>
            </div>

            <FormField control={form.control} name="price" render={({ field }) => (
              <FormItem>
                <FormLabel className="after:content-['*'] after:text-destructive after:ml-0.5">Selling Price (What customers pay)</FormLabel>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">₦</span>
                  <FormControl><Input type="number" step="0.01" min={0} placeholder="0.00" className="pl-7 text-lg font-semibold" {...field} /></FormControl>
                </div>
                <FieldHint>This is the price charged at the POS and shown on all receipts.</FieldHint>
                <FormMessage />
              </FormItem>
            )} />

            {costPrice > 0 && sellingPrice > 0 && (
              <div className={cn(
                "rounded-xl px-4 py-3 flex items-center justify-between text-sm",
                sellingPrice > costPrice ? "bg-emerald-50 border border-emerald-200" : "bg-red-50 border border-red-200"
              )}>
                <span className={sellingPrice > costPrice ? "text-emerald-700" : "text-red-700"}>
                  {sellingPrice > costPrice ? "✅ Profit per unit:" : "⚠️ Selling below cost:"}
                </span>
                <span className={cn("font-bold", sellingPrice > costPrice ? "text-emerald-800" : "text-red-800")}>
                  ₦{Math.abs(sellingPrice - costPrice).toLocaleString("en-NG", { minimumFractionDigits: 2 })}
                  {computedMargin !== null && <span className="font-normal text-xs ml-2">({computedMargin}% margin)</span>}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Sticky footer */}
        <div className="flex-shrink-0 border-t px-6 py-4 flex items-center justify-between gap-3 bg-background">
          <Button type="button" variant="ghost" onClick={onCancel} className="gap-1.5">
            <X className="w-4 h-4" /> Cancel
          </Button>
          <div className="flex gap-2">
            {!isEdit && (
              <Button
                type="submit"
                variant="outline"
                disabled={isPending}
                onClick={() => setAddAnother(true)}
                className="gap-2"
              >
                {isPending && addAnother ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                + Save & Add Another
              </Button>
            )}
            <Button
              type="submit"
              disabled={isPending}
              className="gap-2 min-w-[130px]"
              onClick={() => setAddAnother(false)}
            >
              {isPending && !addAnother ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {isEdit ? "Save Changes" : "Save Product"}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
