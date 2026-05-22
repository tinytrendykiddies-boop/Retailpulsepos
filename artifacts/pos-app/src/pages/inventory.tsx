import { useState, useRef } from "react";
import { useListProducts, useListCategories, useCreateProduct, useUpdateProduct, useDeleteProduct, getListProductsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, Plus, Edit, Trash2, Search, AlertTriangle, Upload, FileSpreadsheet, Crown, CheckCircle, XCircle, Download } from "lucide-react";
import { format } from "date-fns";
import * as XLSX from "xlsx";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  sku: z.string().min(1, "SKU is required"),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  price: z.coerce.number().min(0),
  costPrice: z.coerce.number().min(0),
  stock: z.coerce.number().int().min(0),
  reorderLevel: z.coerce.number().int().min(0),
  unit: z.string().optional(),
});

// ----- Import Modal -----
function normaliseRows(raw: any[], isEnterprise: boolean): { rows: any[]; autoNameCount: number; autoSkuCount: number } {
  const capped = raw.slice(0, isEnterprise ? raw.length : 50);
  let autoNameCount = 0;
  let autoSkuCount = 0;
  const ts = Date.now();
  const rows = capped.map((r, i) => {
    const out = { ...r };
    if (!out.name || String(out.name).trim() === "") {
      out.name = `Unnamed Product ${i + 1}`;
      autoNameCount++;
    }
    if (!out.sku || String(out.sku).trim() === "") {
      out.sku = `IMP-${ts}-${String(i + 1).padStart(3, "0")}`;
      autoSkuCount++;
    }
    if (!out.price) out.price = 0;
    return out;
  });
  return { rows, autoNameCount, autoSkuCount };
}

function ImportModal({ onClose }: { onClose: () => void }) {
  const { store } = useAuth();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawRows, setRawRows] = useState<any[]>([]);
  const [fileName, setFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ success: number; failed: number; errors: string[] } | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const isEnterprise = store?.plan === "enterprise";

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setConfirmed(false);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = new Uint8Array(ev.target!.result as ArrayBuffer);
      const workbook = XLSX.read(data, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" }) as any[];
      setRawRows(rows);
    };
    reader.readAsArrayBuffer(file);
  };

  const hasPriceCol = rawRows.length > 0 && "price" in rawRows[0];
  const { rows: preview, autoNameCount, autoSkuCount } = rawRows.length > 0
    ? normaliseRows(rawRows, isEnterprise)
    : { rows: [], autoNameCount: 0, autoSkuCount: 0 };

  const hasPartialData = autoNameCount > 0 || autoSkuCount > 0;
  const canImport = hasPriceCol && (hasPartialData ? confirmed : true);

  const handleImport = async () => {
    if (!preview.length) return;
    setImporting(true);
    try {
      const res = await fetch(`${BASE}/api/products/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ products: preview }),
      });
      const data = await res.json();
      setResult(data);
      if (data.success > 0) queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
    } catch {
      setResult({ success: 0, failed: preview.length, errors: ["Network error"] });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {!isEnterprise && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-start gap-3 text-sm">
          <Crown className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <span className="font-medium text-amber-900">Basic/Pro plan:</span>{" "}
            <span className="text-amber-700">Import is limited to 50 rows per batch. Upgrade to Enterprise for unlimited bulk import.</span>
          </div>
        </div>
      )}

      <div
        className="border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => fileRef.current?.click()}
      >
        <FileSpreadsheet className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
        <p className="font-medium">{fileName || "Click to select CSV or Excel file"}</p>
        <p className="text-xs text-muted-foreground mt-1">
          Required column: <code>price</code> · Recommended: <code>name</code>, <code>sku</code> · Optional: <code>costPrice</code>, <code>stock</code>, <code>unit</code>, <code>description</code>
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 italic">Missing name or SKU? We'll fill them in automatically — you can edit them later.</p>
        <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFile} />
      </div>

      {rawRows.length > 0 && !hasPriceCol && (
        <div className="text-sm text-destructive bg-destructive/10 px-4 py-3 rounded-lg flex items-center gap-2">
          <XCircle className="w-4 h-4 flex-shrink-0" />
          Missing required column: <strong>price</strong>. Please add a price column to your file.
        </div>
      )}

      {hasPriceCol && hasPartialData && !result && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 space-y-2 text-sm">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <div className="font-medium text-amber-900">Some fields are missing in your file</div>
          </div>
          {autoNameCount > 0 && <p className="text-amber-700 ml-6">• <strong>{autoNameCount}</strong> product{autoNameCount > 1 ? "s" : ""} have no name — will be imported as <em>"Unnamed Product N"</em></p>}
          {autoSkuCount > 0 && <p className="text-amber-700 ml-6">• <strong>{autoSkuCount}</strong> product{autoSkuCount > 1 ? "s" : ""} have no SKU — a unique SKU will be auto-generated</p>}
          <p className="text-amber-700 ml-6 text-xs">You can edit these from the Inventory page after import.</p>
          <label className="flex items-center gap-2 ml-6 cursor-pointer">
            <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="rounded" />
            <span className="text-amber-800 font-medium">I understand — import anyway and I'll fix these later</span>
          </label>
        </div>
      )}

      {hasPriceCol && preview.length > 0 && (
        <>
          <div className="text-sm text-muted-foreground">
            Preview: <strong>{preview.length}</strong> product{preview.length !== 1 ? "s" : ""} ready to import
            {!isEnterprise && rawRows.length > 50 && <span className="text-amber-600"> · {rawRows.length - 50} rows trimmed (plan limit)</span>}
          </div>
          <div className="overflow-auto max-h-[200px] border rounded-lg text-xs">
            <table className="w-full">
              <thead className="bg-muted sticky top-0">
                <tr>
                  {["name", "sku", "price", "costPrice", "stock", "unit"].map(k => (
                    <th key={k} className="px-3 py-2 text-left font-medium">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, 15).map((row, i) => (
                  <tr key={i} className={`border-t ${(row._autoName || row._autoSku) ? "bg-amber-50/50" : "hover:bg-muted/30"}`}>
                    {["name", "sku", "price", "costPrice", "stock", "unit"].map((k, j) => (
                      <td key={j} className="px-3 py-1.5 text-muted-foreground">{String(row[k] ?? "").slice(0, 28)}</td>
                    ))}
                  </tr>
                ))}
                {preview.length > 15 && (
                  <tr><td colSpan={6} className="px-3 py-2 text-center text-muted-foreground italic">...and {preview.length - 15} more rows</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {result && (
        <div className={`rounded-lg px-4 py-3 text-sm ${result.success > 0 ? "bg-emerald-50 border border-emerald-200" : "bg-destructive/10 border border-destructive/20"}`}>
          <div className="flex items-center gap-2 font-medium">
            {result.success > 0 ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-destructive" />}
            {result.success > 0 ? `Imported ${result.success} products successfully` : "Import failed"}
            {result.failed > 0 && ` · ${result.failed} failed`}
          </div>
          {result.success > 0 && hasPartialData && (
            <p className="text-emerald-700 text-xs mt-1">
              Products with auto-generated names/SKUs can be edited in Inventory.
            </p>
          )}
          {result.errors.slice(0, 3).map((e, i) => <p key={i} className="text-muted-foreground text-xs mt-1">{e}</p>)}
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Close</Button>
        {hasPriceCol && !result && (
          <Button onClick={handleImport} disabled={importing || !canImport} className="gap-2">
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Import {preview.length} Products
          </Button>
        )}
        {result?.success && result.success > 0 && (
          <Button onClick={onClose}>Done</Button>
        )}
      </div>
    </div>
  );
}

export default function Inventory() {
  const queryClient = useQueryClient();
  const { store } = useAuth();
  const [search, setSearch] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const { data: products, isLoading } = useListProducts({ search: search || undefined, lowStock: lowStock || undefined });
  const { data: categories } = useListCategories();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", sku: "", description: "", price: 0, costPrice: 0, stock: 0, reorderLevel: 5, unit: "piece" },
  });

  const onSubmit = (data: z.infer<typeof schema>) => {
    const payload = {
      ...data,
      categoryId: data.categoryId && data.categoryId !== "none" ? Number(data.categoryId) : undefined,
      unit: data.unit || "piece",
    };
    if (editingProduct) {
      updateProduct.mutate({ id: editingProduct.id, data: payload }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
          setEditingProduct(null);
          form.reset();
        }
      });
    } else {
      createProduct.mutate({ data: payload }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
          setIsCreateOpen(false);
          form.reset();
        }
      });
    }
  };

  const handleEdit = (product: any) => {
    setEditingProduct(product);
    form.reset({
      name: product.name,
      sku: product.sku,
      description: product.description || "",
      categoryId: product.categoryId ? String(product.categoryId) : "none",
      price: product.price,
      costPrice: product.costPrice,
      stock: product.stock,
      reorderLevel: product.reorderLevel,
      unit: product.unit,
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Delete this product?")) {
      deleteProduct.mutate({ id }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() })
      });
    }
  };

  const handleExport = () => {
    if (!products || products.length === 0) return;
    const rows = products.map(p => ({
      Name: p.name,
      SKU: p.sku,
      Category: p.categoryName ?? "",
      "Selling Price (₦)": p.price,
      "Cost Price (₦)": p.costPrice,
      Stock: p.stock,
      "Reorder Level": p.reorderLevel,
      Unit: p.unit ?? "",
      Description: p.description ?? "",
      "Date Added": format(new Date(p.createdAt), "dd/MM/yyyy"),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [22, 14, 16, 18, 16, 8, 14, 10, 30, 14].map(w => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    const storeName = store?.name ? store.name.replace(/\s+/g, "_") : "store";
    XLSX.writeFile(wb, `${storeName}_products_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
  };

  const ProductForm = ({ isEdit }: { isEdit: boolean }) => (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="name" render={({ field }) => (
            <FormItem><FormLabel>Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="sku" render={({ field }) => (
            <FormItem><FormLabel>SKU</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="price" render={({ field }) => (
            <FormItem><FormLabel>Selling Price</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="costPrice" render={({ field }) => (
            <FormItem><FormLabel>Cost Price</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="stock" render={({ field }) => (
            <FormItem><FormLabel>Stock</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="reorderLevel" render={({ field }) => (
            <FormItem><FormLabel>Reorder Level</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="unit" render={({ field }) => (
            <FormItem><FormLabel>Unit</FormLabel><FormControl><Input {...field} placeholder="piece, kg, box..." /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="categoryId" render={({ field }) => (
            <FormItem><FormLabel>Category</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="none">No category</SelectItem>
                  {categories?.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )} />
        </div>
        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem><FormLabel>Description</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <Button type="submit" className="w-full" disabled={isEdit ? updateProduct.isPending : createProduct.isPending}>
          {isEdit ? "Update Product" : "Add Product"}
        </Button>
      </form>
    </Form>
  );

  const planLimit = store?.plan === "enterprise" ? null : store?.plan === "pro" ? 2000 : store?.plan === "basic" ? 1500 : null;
  const productCount = products?.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Inventory</h1>
          <p className="text-muted-foreground mt-1">
            {planLimit ? `${productCount} / ${planLimit} products` : `${productCount} products`}
            <span className="ml-2 capitalize text-xs bg-muted px-2 py-0.5 rounded-full">{store?.plan || "trial"} plan</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport} disabled={!products || products.length === 0} className="gap-2">
            <Download className="w-4 h-4" /> Export Excel
          </Button>
          <Button variant="outline" onClick={() => setIsImportOpen(true)} className="gap-2">
            <FileSpreadsheet className="w-4 h-4" /> Import CSV/Excel
          </Button>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => { setEditingProduct(null); form.reset({ name: "", sku: "", description: "", price: 0, costPrice: 0, stock: 0, reorderLevel: 5, unit: "piece" }); }}>
                <Plus className="w-4 h-4 mr-2" /> Add Product
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>Add Product</DialogTitle></DialogHeader>
              <ProductForm isEdit={false} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Dialog open={!!editingProduct} onOpenChange={(o) => !o && setEditingProduct(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Edit Product</DialogTitle></DialogHeader>
          <ProductForm isEdit={true} />
        </DialogContent>
      </Dialog>

      <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5" /> Import Products from CSV/Excel
            </DialogTitle>
          </DialogHeader>
          <ImportModal onClose={() => setIsImportOpen(false)} />
        </DialogContent>
      </Dialog>

      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Button variant={lowStock ? "default" : "outline"} onClick={() => setLowStock(!lowStock)}>
          <AlertTriangle className="w-4 h-4 mr-2" /> Low Stock
        </Button>
      </div>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
            ) : products?.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No products found</TableCell></TableRow>
            ) : products?.map(p => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell className="text-muted-foreground">{p.sku}</TableCell>
                <TableCell>{p.categoryName ? <Badge variant="secondary">{p.categoryName}</Badge> : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell>₦{Number(p.price).toFixed(2)}</TableCell>
                <TableCell>₦{Number(p.costPrice).toFixed(2)}</TableCell>
                <TableCell>
                  <span className={p.stock <= p.reorderLevel ? "text-destructive font-semibold" : ""}>
                    {p.stock}
                    {p.stock <= p.reorderLevel && <AlertTriangle className="inline w-3 h-3 ml-1 text-destructive" />}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">{p.unit}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(p)}><Edit className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDelete(p.id)}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
