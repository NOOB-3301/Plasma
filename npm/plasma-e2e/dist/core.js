var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx, extraExtensions, ignoreCase) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        if (extraExtensions) {
            for (var extension in extraExtensions) {
                var suffix = path.slice(-extension.length);
                if (suffix === extension || ignoreCase && suffix.toLowerCase() === extension.toLowerCase()) {
                    var output = extraExtensions[extension];
                    return output === extension ? path : path.slice(0, -extension.length) + output;
                }
            }
        }
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
// e2e's own classes, from the copy that the project under test uses: errors of another copy would not be known to its
// runner. A linked checkout of this package has no `node_modules` of its own, so the project is asked first.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
function fromProject() {
    for (let dir = process.cwd();; dir = dirname(dir)) {
        const root = join(dir, "node_modules", "@e2e-dev", "core");
        if (existsSync(join(root, "package.json"))) {
            const entry = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).exports?.["./engine"];
            const file = typeof entry === "string" ? entry : entry?.default;
            if (file)
                return pathToFileURL(join(root, file)).href;
        }
        if (dirname(dir) === dir)
            return undefined;
    }
}
const found = fromProject();
export const core = found ? await import(__rewriteRelativeImportExtension(found)) : await import("@e2e-dev/core/engine");
