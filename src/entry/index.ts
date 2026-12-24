import { mount } from "svelte"
import { prepareApi } from "../lib/api-base"
import ServiceHome from "./ServiceHome.svelte"

const target = document.getElementById("service-home")!
if (prepareApi(target, location.origin)) mount(ServiceHome, { target })
