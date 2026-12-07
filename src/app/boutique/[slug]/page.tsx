import {ServiceShell} from "@/app/components/ServicePages";
import {StorefrontPage} from "@/app/components/CustomerFeatures";
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;return <ServiceShell><StorefrontPage slug={slug}/></ServiceShell>}