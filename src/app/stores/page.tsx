import StoreWorkspace from "@/app/components/StoreWorkspace";
import {ServiceShell} from "@/app/components/ServicePages";
import {StoreFulfillmentPage,StoreProductBrandEditor} from "@/app/components/CustomerFeatures";
export default function Page(){return <ServiceShell><StoreWorkspace/><StoreFulfillmentPage/><StoreProductBrandEditor/></ServiceShell>}