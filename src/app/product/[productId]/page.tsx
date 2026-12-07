import ProductDetail from "@/app/components/ProductDetail";
import {ProductEngagement} from "@/app/components/CustomerFeatures";
import {ServiceShell} from "@/app/components/ServicePages";
export default async function Page({params}:{params:Promise<{productId:string}>}){const {productId}=await params;return <ServiceShell><ProductDetail productId={productId}/><ProductEngagement productId={productId}/></ServiceShell>}