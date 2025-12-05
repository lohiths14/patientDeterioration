# Design Document: PWA Icons Generation

## Overview

This design addresses the missing PWA icons (icon-192.png and icon-512.png) referenced in manifest.json. The implementation creates a complete icon generation pipeline that produces all required icon sizes from a single source image, including PWA icons, maskable icons, favicons, and Apple touch icons. The pipeline integrates with the build process to ensure icon availability and manifest synchronization.

## Architecture

```mermaid
graph TB
    subgraph "Source"
        A[Source Icon - SVG/PNG]
    end
    
    subgraph "Generation Pipeline"
        B[Icon Generator Script]
        C[Sharp Image Library]
        D[SVG Renderer]
    end
    
    subgraph "Output Icons"
        E[PWA Icons - 192, 512]
        F[Maskable Icons]
        G[Favicons - 16, 32, 48]
        H[Apple Touch Icon - 180]
        I[favicon.ico]
    end
    
    subgraph "Integration"
        J[manifest.json]
        K[index.html]
        L[Build Validation]
    end
    
    A --> B
    B --> C & D
    C --> E & F & G & H & I
    E & F --> J
    G & H --> K
    J & K --> L
```

## Components and Interfaces

### File Structure

```
scripts/
└── generate-icons.ts         # Icon generation script

client/
├── public/
│   ├── icons/
│   │   ├── icon-192.png      # PWA icon
│   │   ├── icon-512.png      # PWA icon
│   │   ├── icon-192-maskable.png
│   │   ├── icon-512-maskable.png
│   │   ├── apple-touch-icon.png
│   │   ├── favicon-16x16.png
│   │   ├── favicon-32x32.png
│   │   └── favicon-48x48.png
│   ├── favicon.ico           # Multi-size favicon
│   └── manifest.json         # Updated with icon paths
├── src/
│   └── assets/
│       └── icon-source.svg   # Source icon file
└── index.html                # Updated with icon links

```

### Icon Generator Interface

```typescript
// scripts/generate-icons.ts
interface IconConfig {
  size: number;
  name: string;
  purpose?: 'any' | 'maskable' | 'any maskable';
  padding?: number;  // For maskable icons
}

interface GeneratorConfig {
  sourcePath: string;
  outputDir: string;
  icons: IconConfig[];
  faviconSizes: number[];
  appleTouchIconSize: number;
  backgroundColor: string;
  optimizationLevel: number;
}

async function generateIcons(config: GeneratorConfig): Promise<GenerationResult>;

interface GenerationResult {
  success: boolean;
  generatedFiles: string[];
  errors: string[];
  totalSize: number;
}
```

### Icon Validation Interface

```typescript
// scripts/validate-icons.ts
interface ValidationResult {
  valid: boolean;
  missingIcons: string[];
  invalidDimensions: { file: string; expected: number; actual: number }[];
  manifestErrors: string[];
}

async function validateIcons(manifestPath: string, publicDir: string): Promise<ValidationResult>;
```

## Data Models

### Icon Specification

```typescript
// Icon sizes and configurations
const PWA_ICONS: IconConfig[] = [
  { size: 192, name: 'icon-192.png', purpose: 'any maskable' },
  { size: 512, name: 'icon-512.png', purpose: 'any maskable' },
];

const MASKABLE_ICONS: IconConfig[] = [
  { size: 192, name: 'icon-192-maskable.png', purpose: 'maskable', padding: 0.1 },
  { size: 512, name: 'icon-512-maskable.png', purpose: 'maskable', padding: 0.1 },
];

const FAVICON_SIZES = [16, 32, 48];
const APPLE_TOUCH_ICON_SIZE = 180;
```

### Manifest Icon Entry

```typescript
interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}

// Updated manifest.json structure
interface WebAppManifest {
  name: string;
  short_name: string;
  icons: ManifestIcon[];
  // ... other fields
}
```

### Generation Report

```typescript
interface IconGenerationReport {
  timestamp: string;
  sourceFile: string;
  generatedIcons: {
    path: string;
    size: number;
    dimensions: { width: number; height: number };
    fileSize: number;
  }[];
  totalFileSize: number;
  optimizationSavings: number;
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Favicon size generation
*For any* required favicon size (16x16, 32x32, 48x48), the generation script SHALL produce a PNG file with exact dimensions matching the specified size.
**Validates: Requirements 3.2**

### Property 2: Icon generation completeness
*For any* source image provided to the generation script, all required icon sizes (192, 512, favicons, apple-touch-icon) SHALL be generated.
**Validates: Requirements 5.1**

### Property 3: Icon file optimization
*For any* generated icon file, the file size SHALL be optimized (PNG compression applied) and below a reasonable threshold for web delivery (e.g., < 50KB for 512px icons).
**Validates: Requirements 5.2**

### Property 4: Manifest icon reference validity
*For any* icon referenced in manifest.json, the corresponding file SHALL exist in the public directory with matching dimensions.
**Validates: Requirements 5.4**

## Error Handling

### Source Image Errors
- Validate source image exists before generation
- Check minimum source resolution (recommend 1024x1024)
- Support both SVG and PNG source formats
- Report clear error if source is invalid

### Generation Errors
- Handle Sharp library errors gracefully
- Report which specific icons failed to generate
- Continue generating remaining icons on partial failure
- Provide detailed error messages for debugging

### Validation Errors
- List all missing icons clearly
- Report dimension mismatches with expected vs actual
- Validate manifest.json icon entries match files
- Fail build if validation fails

## Testing Strategy

### Unit Testing
- Test icon dimension calculation
- Test file path generation
- Test manifest update logic
- Test validation logic

### Property-Based Testing
- Generate random source image sizes and verify output dimensions
- Test optimization produces smaller files
- Verify all required sizes are generated

**Property-Based Testing Library:** fast-check

**Test Annotation Format:** Each property-based test MUST include:
```typescript
// **Feature: pwa-icons-generation, Property {number}: {property_text}**
```

### Integration Testing
- Test full generation pipeline
- Test manifest.json updates correctly
- Test index.html link tags are correct
- Test build validation catches missing icons

### Visual Testing (Manual)
- Verify icons display correctly in browser tab
- Test PWA installation on Android/iOS
- Verify maskable icons in different launcher shapes
- Check icon clarity at small sizes

### Test Pattern
```typescript
// **Feature: pwa-icons-generation, Property 4: Manifest icon reference validity**
describe('Icon Validation', () => {
  it('validates all manifest icons exist', async () => {
    const manifest = JSON.parse(fs.readFileSync('client/public/manifest.json', 'utf-8'));
    
    for (const icon of manifest.icons) {
      const iconPath = path.join('client/public', icon.src);
      expect(fs.existsSync(iconPath)).toBe(true);
      
      const metadata = await sharp(iconPath).metadata();
      const expectedSize = parseInt(icon.sizes.split('x')[0]);
      expect(metadata.width).toBe(expectedSize);
      expect(metadata.height).toBe(expectedSize);
    }
  });
});
```

## Implementation Notes

### Sharp Library Usage
```typescript
import sharp from 'sharp';

// Generate PWA icon
await sharp(sourcePath)
  .resize(192, 192, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
  .png({ quality: 90, compressionLevel: 9 })
  .toFile('client/public/icons/icon-192.png');

// Generate maskable icon with safe zone padding
const padding = Math.floor(512 * 0.1); // 10% padding
await sharp(sourcePath)
  .resize(512 - padding * 2, 512 - padding * 2)
  .extend({ top: padding, bottom: padding, left: padding, right: padding, background: '#0f172a' })
  .png({ quality: 90 })
  .toFile('client/public/icons/icon-512-maskable.png');
```

### NPM Script Integration
```json
{
  "scripts": {
    "generate:icons": "tsx scripts/generate-icons.ts",
    "validate:icons": "tsx scripts/validate-icons.ts",
    "prebuild": "npm run generate:icons && npm run validate:icons"
  }
}
```
