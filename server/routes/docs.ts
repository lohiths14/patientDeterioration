/**
 * OpenAPI Documentation Routes
 * Serves API documentation using Swagger UI and OpenAPI spec
 */

import { Router, Request, Response } from "express";
import { openApiSpec } from "../lib/openapi";

const router = Router();

/**
 * Serve OpenAPI specification as JSON
 * GET /api/docs/openapi.json
 */
router.get("/openapi.json", (_req: Request, res: Response) => {
  res.setHeader("Content-Type", "application/json");
  res.json(openApiSpec);
});

/**
 * Serve OpenAPI specification as YAML (simplified)
 * GET /api/docs/openapi.yaml
 */
router.get("/openapi.yaml", (_req: Request, res: Response) => {
  res.setHeader("Content-Type", "text/yaml");
  res.send(jsonToYaml(openApiSpec));
});

/**
 * Serve Swagger UI HTML
 * GET /api/docs
 */
router.get("/", (_req: Request, res: Response) => {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Patient Deterioration API - Documentation</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui.css" />
  <style>
    body {
      margin: 0;
      padding: 0;
    }
    .swagger-ui .topbar {
      display: none;
    }
    .swagger-ui .info {
      margin: 20px 0;
    }
    .swagger-ui .info .title {
      font-size: 2rem;
    }
    .custom-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      text-align: center;
    }
    .custom-header h1 {
      margin: 0;
      font-size: 1.8rem;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
    }
    .custom-header p {
      margin: 10px 0 0;
      opacity: 0.9;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
    }
    .nav-links {
      margin-top: 15px;
    }
    .nav-links a {
      color: white;
      margin: 0 10px;
      text-decoration: none;
      padding: 8px 16px;
      border: 1px solid rgba(255,255,255,0.5);
      border-radius: 4px;
      font-size: 0.9rem;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
    }
    .nav-links a:hover {
      background: rgba(255,255,255,0.1);
    }
  </style>
</head>
<body>
  <div class="custom-header">
    <h1>🏥 Patient Deterioration Prediction System</h1>
    <p>AI-Powered Clinical Decision Support API</p>
    <div class="nav-links">
      <a href="/api/docs/openapi.json" download>📄 OpenAPI JSON</a>
      <a href="/api/docs/openapi.yaml" download>📄 OpenAPI YAML</a>
      <a href="/">🏠 Back to App</a>
    </div>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-bundle.js"></script>
  <script src="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-standalone-preset.js"></script>
  <script>
    window.onload = function() {
      window.ui = SwaggerUIBundle({
        url: "/api/docs/openapi.json",
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset
        ],
        plugins: [
          SwaggerUIBundle.plugins.DownloadUrl
        ],
        layout: "StandaloneLayout",
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        syntaxHighlight: {
          theme: "monokai"
        },
        requestSnippetsEnabled: true,
        tryItOutEnabled: true
      });
    }
  </script>
</body>
</html>
  `.trim();

  res.setHeader("Content-Type", "text/html");
  res.send(html);
});

/**
 * Serve ReDoc documentation (alternative UI)
 * GET /api/docs/redoc
 */
router.get("/redoc", (_req: Request, res: Response) => {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Patient Deterioration API - ReDoc</title>
  <link href="https://fonts.googleapis.com/css?family=Montserrat:300,400,700|Roboto:300,400,700" rel="stylesheet">
  <style>
    body {
      margin: 0;
      padding: 0;
    }
  </style>
</head>
<body>
  <redoc spec-url="/api/docs/openapi.json"></redoc>
  <script src="https://cdn.redoc.ly/redoc/latest/bundles/redoc.standalone.js"></script>
</body>
</html>
  `.trim();

  res.setHeader("Content-Type", "text/html");
  res.send(html);
});

/**
 * API info endpoint
 * GET /api/docs/info
 */
router.get("/info", (_req: Request, res: Response) => {
  res.json({
    name: openApiSpec.info.title,
    version: openApiSpec.info.version,
    description: "AI-powered clinical decision support system for real-time patient monitoring",
    documentation: {
      swagger: "/api/docs",
      redoc: "/api/docs/redoc",
      openapi_json: "/api/docs/openapi.json",
      openapi_yaml: "/api/docs/openapi.yaml",
    },
    endpoints: {
      total: Object.keys(openApiSpec.paths).length,
      tags: openApiSpec.tags.map((t: { name: string; description: string }) => ({
        name: t.name,
        description: t.description,
      })),
    },
    contact: openApiSpec.info.contact,
    license: openApiSpec.info.license,
  });
});

/**
 * Simple JSON to YAML converter
 * Note: This is a basic implementation - for production, use a proper YAML library
 */
function jsonToYaml(obj: unknown, indent = 0): string {
  const spaces = "  ".repeat(indent);

  if (obj === null || obj === undefined) {
    return "null";
  }

  if (typeof obj === "boolean" || typeof obj === "number") {
    return String(obj);
  }

  if (typeof obj === "string") {
    // Check if string needs quoting
    if (
      obj.includes(":") ||
      obj.includes("#") ||
      obj.includes("\n") ||
      obj.startsWith(" ") ||
      obj.endsWith(" ") ||
      /^[\[\]{}>|*&!%@`]/.test(obj)
    ) {
      // Use literal block scalar for multi-line strings
      if (obj.includes("\n")) {
        const lines = obj.split("\n");
        return `|\n${lines.map((line) => spaces + "  " + line).join("\n")}`;
      }
      return `"${obj.replace(/"/g, '\\"')}"`;
    }
    return obj;
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) return "[]";
    return obj
      .map((item) => {
        const value = jsonToYaml(item, indent + 1);
        if (typeof item === "object" && item !== null) {
          return `\n${spaces}- ${value.trim()}`;
        }
        return `\n${spaces}- ${value}`;
      })
      .join("");
  }

  if (typeof obj === "object") {
    const entries = Object.entries(obj);
    if (entries.length === 0) return "{}";

    return entries
      .map(([key, value]) => {
        const yamlValue = jsonToYaml(value, indent + 1);
        if (typeof value === "object" && value !== null && !Array.isArray(value)) {
          return `\n${spaces}${key}:${yamlValue}`;
        }
        if (Array.isArray(value)) {
          return `\n${spaces}${key}:${yamlValue}`;
        }
        return `\n${spaces}${key}: ${yamlValue}`;
      })
      .join("");
  }

  return String(obj);
}

export default router;
