import {getDb,json} from "@/lib/shop";
export const dynamic="force-dynamic";
const covers:Record<string,string>={
 "cat-food":"https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=85",
 "cat-fashion":"https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85",
 "cat-documents":"https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=85",
 "cat-electronics":"https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=85",
 "cat-appliances":"https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=900&q=85",
 "cat-beauty":"https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=85",
 "cat-home":"https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=85",
 "cat-services":"https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
 "cat-other":"https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=85"
};
export async function GET(){const db=await getDb();const rows=await db.prepare("SELECT c.id,c.name,c.slug,c.description,c.sort_order,COUNT(p.id) AS product_count FROM categories c LEFT JOIN products p ON p.category_id=c.id AND p.status='active' GROUP BY c.id ORDER BY c.sort_order,c.name").all<Record<string,unknown>>();return json({categories:rows.results.map(c=>({...c,image_url:covers[String(c.id)]||covers["cat-other"]}))});}
