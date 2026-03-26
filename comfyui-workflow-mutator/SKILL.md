---
name: comfyui-workflow-mutator
description: Modify, refine, analyze, and understand ComfyUI workflows. Ingest from .json or .png, perform structural graph mutations (add/remove/rewire nodes, insert subgraphs, toggle bypass/mute), and optionally validate/execute via MCP.
---

# ComfyUI Workflow Mutator

This skill ingests existing ComfyUI workflows, helps the user understand them, and performs structural graph mutations — adding, removing, and rewiring nodes and subgraphs. Phase 1 focuses on refining existing workflows; building from scratch is deferred.

**Project home:** `G:/Dev/tools/ComfyClaudeBuilder`

**Trigger when:** The user wants to modify, refine, analyze, or understand a ComfyUI workflow — loading a file (.json or .png), adding/removing/swapping nodes, inserting subgraphs (upscale, ControlNet, LoRA, IP-Adapter), toggling/bypassing sections, or understanding what an existing workflow does.

**Do NOT trigger when:** Building a workflow from scratch, installing models or custom nodes, prompt engineering unrelated to graph structure, or ComfyUI server management.

---

## Execution Flow

Follow these steps in order. Steps 5 and 6 are optional (require ComfyUI running via MCP).

```
1. INGEST    .json → Read tool  |  .png → python G:/Dev/tools/ComfyClaudeBuilder/tools/png_extract.py <path>
2. SUMMARIZE Layer 1 always; Layer 2/3 on request
3. MUTATE    Loop: user describes change → edit JSON → show diff → repeat
4. SAVE      workflows/drafts/<original_name>_modified.json
5. VALIDATE  (optional) validate_workflow via MCP
6. EXECUTE   (optional) convert UI→API if needed → review gate → enqueue
```

Steps 1–4 work without ComfyUI running. Steps 5–6 skip gracefully if the server is unreachable.

---

## Step 1 — Ingestion

### JSON files

Read the file with the Read tool. Detect the format by inspecting the structure:

**UI format** (preferred):
- Nodes have `mode`, `pos`, `size`, `flags` fields
- Top-level `links` array exists
- Top-level `groups` array may exist

**API format** (secondary):
- Flat dictionary with string keys (`"1"`, `"2"`, ...)
- Each value has `class_type` and `inputs`
- No layout metadata, no `links` array

Preserve whichever format was given. UI format is preferred because it supports bypass/mute and preserves layout.

### PNG files

Extract embedded workflow metadata:

```bash
python G:/Dev/tools/ComfyClaudeBuilder/tools/png_extract.py <path_to_png>
```

The script parses PNG chunks (`tEXt`, `iTXt`, `zTXt`) and outputs JSON to stdout:

```json
{
  "workflow": { ... },
  "prompt": { ... },
  "metadata": {
    "prompt_text": "a __style__ photo of __subject__",
    "resolved_prompt": "a cyberpunk photo of a cat",
    "wildcards": [
      { "name": "__style__", "resolved": "cyberpunk" },
      { "name": "__subject__", "resolved": "a cat" }
    ],
    "model": "flux1-dev-fp8.safetensors",
    "seed": 12345
  }
}
```

**Priority:** Use `workflow` (UI format) over `prompt` (API format) when both exist.

---

## Step 2 — Summary (Layered)

### Layer 1 — Pipeline overview (always show)

Present this summary immediately after ingestion:

```
Workflow: <name> (<N> nodes)
Pipeline: NodeA → NodeB → NodeC → ...
Resolution: WxH | Steps: N | CFG: N | Sampler: name
Model: filename
LoRAs: filename (strength: N)  [or "none"]
Bypassed: [list or "none"]
```

Determine the pipeline shape by tracing connections from model loaders through sampling to output. Report key generation parameters, active model/LoRA filenames, and any bypassed or muted nodes.

Example:
```
Workflow: txt2img_flux_lora (12 nodes)
Pipeline: UNETLoader → LoraLoaderModelOnly → KSampler → VAEDecode → SaveImage
Resolution: 1024x1024 | Steps: 20 | CFG: 1.0 | Sampler: euler
Model: flux1-dev-fp8.safetensors
LoRAs: aesthetic_v2.safetensors (strength: 0.8)
Bypassed: none
```

### Layer 2 — Node inventory (on request)

List every node with class type, key input values, and connections. Group logically:
1. Loading (checkpoints, VAE, CLIP, LoRA)
2. Conditioning (text encode, ControlNet)
3. Sampling (KSampler, latent)
4. Output (decode, save, preview)

### Layer 3 — Single node detail (on request)

Full dump of one node: all inputs with values, all outputs with connections, `mode` value, `widgets_values`, `properties`.

Choose the appropriate layer based on context. Simple parameter changes need only Layer 1. Complex rewiring may require Layer 2 to identify all affected connections.

---

## Step 3 — Mutation Rules

### Node IDs

- **UI format:** Nodes have integer `id` fields. Assign new nodes IDs starting from `max(existing_ids) + 1`, incrementing for each additional node.
- **API format:** Nodes are keyed by string IDs. Same rule — `str(max(int(existing_keys)) + 1)`.

### Connections — UI format

Links are stored in the top-level `links` array. Each link is a 6-element array:

```
[link_id, origin_node_id, origin_slot, target_node_id, target_slot, type_string]
```

Example — connecting CheckpointLoaderSimple (node 4) MODEL output (slot 0) to KSampler (node 7) model input (slot 0):

```json
[12, 4, 0, 7, 0, "MODEL"]
```

Nodes reference links in two places:
- **Target node:** `inputs[slot_index].link` = `link_id` (integer or null)
- **Source node:** `outputs[slot_index].links` = `[link_id, ...]` (array of integers)

When adding a connection:
1. Create a new entry in the top-level `links` array
2. Set `target_node.inputs[target_slot].link = new_link_id`
3. Append `new_link_id` to `source_node.outputs[origin_slot].links`

When removing a connection:
1. Remove the entry from the top-level `links` array
2. Set `target_node.inputs[target_slot].link = null`
3. Remove the link_id from `source_node.outputs[origin_slot].links`

### Connections — API format

Connections are inline within each node's `inputs`:

```json
{
  "7": {
    "class_type": "KSampler",
    "inputs": {
      "model": ["4", 0],
      "positive": ["6", 0],
      "negative": ["5", 0],
      "latent_image": ["3", 0],
      "seed": 42,
      "steps": 20,
      "cfg": 1.0,
      "sampler_name": "euler",
      "scheduler": "normal",
      "denoise": 1.0
    }
  }
}
```

Connected inputs use the format `["source_node_id", output_slot_index]`. Scalar inputs are literal values.

### Bypass / Mute (UI format only)

The `mode` field on each node controls execution:

| mode | State | Behavior |
|------|-------|----------|
| 0 | Active | Node executes normally (default) |
| 2 | Muted | Node is skipped, produces no output |
| 4 | Bypassed | Node is skipped, first input passed through to output |

**Toggleable subgraphs:** When inserting a subgraph that the user may want to enable/disable in the ComfyUI UI (e.g., ControlNet, upscale chain), set all nodes in that subgraph to `mode: 4` (bypassed) by default.

**API format limitation:** Bypass/mute is not available in API-format workflows. If the user requests a toggleable subgraph on an API-format workflow, inform them that toggle support requires UI format and offer to add the nodes in active mode (`mode: 0`) instead. Do not silently ignore the toggle request.

### Preserving metadata

In UI format, **never drop** these fields when modifying the JSON:
- `pos` — node position `[x, y]`
- `size` — node dimensions `[width, height]`
- `flags` — UI flags object
- `properties` — node properties
- `widgets_values` — widget state array
- `color` / `bgcolor` — node colors
- `groups` — top-level groups array

### Positioning new nodes

When inserting new nodes, offset from the insertion point:
- **Sequential nodes** (in series): X + 250px per node
- **Parallel nodes** (stacked): Y + 80px per node
- **Default node size:** `[315, 170]`

This does not need to be pixel-perfect — just readable enough in the ComfyUI UI.

### New link IDs

Assign new link IDs starting from `max(existing_link_ids) + 1`, incrementing for each new link. Scan the entire `links` array to find the current maximum.

### Slot type compatibility

Always verify that the output type matches the input type before wiring a connection. Common type chains:

```
MODEL → KSampler.model
CLIP → CLIPTextEncode.clip → CONDITIONING → KSampler.positive / .negative
LATENT → KSampler.latent_image → LATENT → VAEDecode.samples → IMAGE → SaveImage.images
VAE → VAEDecode.vae / VAEEncode.vae
```

If unsure about a node's slot types, query `get_object_info` via MCP. Before wiring connections for unfamiliar node types, read `G:/Dev/tools/ComfyClaudeBuilder/skills/comfyui-workflow-mutator/node-reference.md`.

---

## Subgraph Insertion Algorithm

When inserting a known subgraph pattern (upscale chain, ControlNet, LoRA, IP-Adapter, VAE bridge):

1. **Read the pattern.** Load `G:/Dev/tools/ComfyClaudeBuilder/skills/comfyui-workflow-mutator/subgraph-patterns.md` for the specific pattern's nodes, wiring, and defaults.

2. **Identify the insertion point.** Determine which existing connection to splice into (e.g., "after VAEDecode", "between CLIPTextEncode and KSampler").

3. **Create new nodes.** Assign sequential IDs starting from `max(existing_ids) + 1`.

4. **Rewire connections:**
   - Disconnect the existing link between source and downstream
   - Connect source output → new subgraph first node input
   - Connect new subgraph last node output → original downstream node input
   - Wire internal connections within the subgraph

5. **Update all references.** Modify the `links` array and all affected node `inputs[].link` and `outputs[].links[]` values.

6. **Assign new link IDs.** Start from `max(existing_link_ids) + 1`.

7. **Set mode for toggleable insertion.** If the subgraph should be toggleable, set all new nodes to `mode: 4`.

---

## Step 4 — Save

Save the modified workflow to:

```
workflows/drafts/<original_filename>_modified.json
```

- If no original filename is available, ask the user for a name.
- The original file is **never modified** — it serves as the implicit rollback point.
- Multiple mutations within a session accumulate on the in-memory copy. Saving writes a snapshot to drafts.

---

## Step 5 — Validate (Optional, MCP)

Call `validate_workflow` via MCP to perform a dry-run validation.

- **Valid:** Report success, offer to proceed to execution.
- **Errors:** Read `G:/Dev/tools/ComfyClaudeBuilder/skills/comfyui-workflow-mutator/troubleshooting.md`, diagnose the error, and suggest fixes. If the user approves a fix, loop back to Step 3 (Mutate).

---

## Step 6 — Execute (Optional, MCP)

### UI → API format conversion

If the workflow is in UI format, convert to API format before submission:
1. Strip all layout fields (`pos`, `size`, `flags`, `color`, `bgcolor`, `groups`, `links`)
2. Flatten to `{ "nodeId": { "class_type": "...", "inputs": { ... } } }` structure
3. Remove muted nodes (`mode: 2`) entirely
4. For bypassed nodes (`mode: 4`): rewire — connect the bypassed node's upstream source directly to its downstream consumers
5. Convert integer node IDs to string keys

### Review gate

Before executing, present a review block and wait for explicit user approval:

```
## review — [workflow name]
nodes added / changed:
  - [NodeType] — [role]
models referenced:
  - [filename] — [type]
estimated VRAM: ~X GB  (flag if > 20 GB)
action: [submit] → waiting for approval
```

Do **not** execute without approval.

### Execution

After approval:
1. Call `enqueue_workflow` via MCP
2. Poll `get_job_status` for the result
3. Report success or failure to the user

---

## VRAM Constraints

RTX 4090, 24 GB. Flag anything estimated above 20 GB.

| Workload | Estimate |
|---|---|
| Flux Dev fp8 | ~12 GB |
| Flux Dev bf16 | ~20 GB |
| Flux + LoRA + upscale | ~18-22 GB (flag) |
| WAN video | ~16-20 GB |
| SDXL + hires fix | ~10-14 GB |
| Two models simultaneously | Likely OOM |

Include the VRAM estimate in the review block (Step 6). If the estimate exceeds 20 GB, add a warning. Failed workflows due to VRAM are acceptable — retry with lower settings.

---

## Reference File Loading

Load these files **on demand**, not on every invocation:

- **Before inserting a known subgraph pattern:** read `G:/Dev/tools/ComfyClaudeBuilder/skills/comfyui-workflow-mutator/subgraph-patterns.md`
- **Before wiring connections for unfamiliar node types:** read `G:/Dev/tools/ComfyClaudeBuilder/skills/comfyui-workflow-mutator/node-reference.md`
- **When validation fails or execution errors occur:** read `G:/Dev/tools/ComfyClaudeBuilder/skills/comfyui-workflow-mutator/troubleshooting.md`

---

## Rollback

- The original file is **never modified**.
- If the user says "start over," re-read the original file and discard all in-memory mutations.
- Multiple mutations accumulate in memory. Each save writes a snapshot to `workflows/drafts/`.

---

## MCP Tools Reference

These tools are available when ComfyUI is running via `artokun/comfyui-mcp`:

| Tool | Purpose |
|---|---|
| `get_object_info` | Query available node types and slot definitions |
| `validate_workflow` | Dry-run validation before execution |
| `enqueue_workflow` | Submit workflow for execution |
| `get_job_status` | Poll execution result |
| `list_models` | Verify model filenames exist |

MCP is optional for Steps 1–4. Required only for validation (Step 5) and execution (Step 6).
