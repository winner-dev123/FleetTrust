import type { Messages } from "../../en.js";

import { root } from "./root.js";
import { webAdmin } from "./web-admin.js";
import { webApp } from "./web-app.js";
import { webOrg } from "./web-org.js";
import { web } from "./web.js";

export const pt: Messages = { ...root, web: { ...web, app: webApp, org: webOrg, admin: webAdmin } };
