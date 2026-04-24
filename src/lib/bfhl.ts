export type Hierarchy = {
  root: string;
  tree: Record<string, unknown>;
  depth?: number;
  has_cycle?: true;
};

export type BfhlResponse = {
  user_id: string;
  email_id: string;
  college_roll_number: string;
  hierarchies: Hierarchy[];
  invalid_entries: string[];
  duplicate_edges: string[];
  summary: {
    total_trees: number;
    total_cycles: number;
    largest_tree_root: string;
  };
};

type ParsedEdge = {
  parent: string;
  child: string;
  canonical: string;
};

const NODE_EDGE_REGEX = /^[A-Z]->[A-Z]$/;

const USER_ID = process.env.BFHL_USER_ID ?? "yourname_ddmmyyyy";
const EMAIL_ID = process.env.BFHL_EMAIL_ID ?? "your.email@college.edu";
const COLLEGE_ROLL_NUMBER =
  process.env.BFHL_COLLEGE_ROLL_NUMBER ?? "YOUR_ROLL_NUMBER";

function normalizeEntry(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }
  return String(value ?? "").trim();
}

function parseEdge(entry: string): ParsedEdge | null {
  if (!NODE_EDGE_REGEX.test(entry)) {
    return null;
  }

  const [parent, child] = entry.split("->");
  if (parent === child) {
    return null;
  }

  return {
    parent,
    child,
    canonical: `${parent}->${child}`,
  };
}

function collectNodesInOrder(
  edges: Array<{ parent: string; child: string }>,
): string[] {
  const order: string[] = [];
  const seen = new Set<string>();

  for (const edge of edges) {
    if (!seen.has(edge.parent)) {
      seen.add(edge.parent);
      order.push(edge.parent);
    }
    if (!seen.has(edge.child)) {
      seen.add(edge.child);
      order.push(edge.child);
    }
  }

  return order;
}

function buildComponentMap(
  nodes: string[],
  edges: Array<{ parent: string; child: string }>,
): string[][] {
  const undirected = new Map<string, Set<string>>();

  for (const node of nodes) {
    undirected.set(node, new Set());
  }

  for (const edge of edges) {
    undirected.get(edge.parent)?.add(edge.child);
    undirected.get(edge.child)?.add(edge.parent);
  }

  const visited = new Set<string>();
  const components: string[][] = [];

  for (const node of nodes) {
    if (visited.has(node)) {
      continue;
    }

    const queue = [node];
    visited.add(node);
    const component: string[] = [];

    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) {
        continue;
      }
      component.push(current);

      const neighbors = undirected.get(current);
      if (!neighbors) {
        continue;
      }

      for (const next of neighbors) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    components.push(component);
  }

  return components;
}

function hasCycleInComponent(
  component: string[],
  adjacency: Map<string, string[]>,
): boolean {
  const componentSet = new Set(component);
  const color = new Map<string, 0 | 1 | 2>();

  for (const node of component) {
    color.set(node, 0);
  }

  const dfs = (node: string): boolean => {
    color.set(node, 1);

    const children = adjacency.get(node) ?? [];
    for (const child of children) {
      if (!componentSet.has(child)) {
        continue;
      }

      const childColor = color.get(child) ?? 0;
      if (childColor === 1) {
        return true;
      }
      if (childColor === 0 && dfs(child)) {
        return true;
      }
    }

    color.set(node, 2);
    return false;
  };

  for (const node of component) {
    if ((color.get(node) ?? 0) === 0 && dfs(node)) {
      return true;
    }
  }

  return false;
}

function buildTree(
  root: string,
  adjacency: Map<string, string[]>,
): Record<string, unknown> {
  const buildNode = (node: string): Record<string, unknown> => {
    const children = [...(adjacency.get(node) ?? [])].sort();
    const nodeObject: Record<string, unknown> = {};

    for (const child of children) {
      nodeObject[child] = buildNode(child);
    }

    return nodeObject;
  };

  return {
    [root]: buildNode(root),
  };
}

function calculateDepth(
  root: string,
  adjacency: Map<string, string[]>,
): number {
  const dfs = (node: string): number => {
    const children = adjacency.get(node) ?? [];
    if (children.length === 0) {
      return 1;
    }

    let maxChildDepth = 0;
    for (const child of children) {
      const childDepth = dfs(child);
      if (childDepth > maxChildDepth) {
        maxChildDepth = childDepth;
      }
    }

    return maxChildDepth + 1;
  };

  return dfs(root);
}

export function processBfhlPayload(payload: unknown): BfhlResponse {
  const input =
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    Array.isArray((payload as { data?: unknown }).data)
      ? ((payload as { data: unknown[] }).data ?? [])
      : [];

  const invalidEntries: string[] = [];
  const duplicateEdges: string[] = [];
  const seenEdges = new Set<string>();
  const recordedDuplicates = new Set<string>();

  const uniqueValidEdges: ParsedEdge[] = [];

  for (const rawEntry of input) {
    const normalized = normalizeEntry(rawEntry);
    const parsed = parseEdge(normalized);

    if (!parsed) {
      invalidEntries.push(normalized);
      continue;
    }

    if (seenEdges.has(parsed.canonical)) {
      if (!recordedDuplicates.has(parsed.canonical)) {
        duplicateEdges.push(parsed.canonical);
        recordedDuplicates.add(parsed.canonical);
      }
      continue;
    }

    seenEdges.add(parsed.canonical);
    uniqueValidEdges.push(parsed);
  }

  const childToParent = new Map<string, string>();
  const effectiveEdges: Array<{ parent: string; child: string }> = [];

  for (const edge of uniqueValidEdges) {
    if (childToParent.has(edge.child)) {
      continue;
    }

    childToParent.set(edge.child, edge.parent);
    effectiveEdges.push({ parent: edge.parent, child: edge.child });
  }

  const nodeOrder = collectNodesInOrder(effectiveEdges);
  const nodeOrderIndex = new Map<string, number>();
  nodeOrder.forEach((node, index) => {
    nodeOrderIndex.set(node, index);
  });

  const adjacency = new Map<string, string[]>();
  const indegree = new Map<string, number>();

  for (const node of nodeOrder) {
    adjacency.set(node, []);
    indegree.set(node, 0);
  }

  for (const edge of effectiveEdges) {
    adjacency.get(edge.parent)?.push(edge.child);
    indegree.set(edge.child, (indegree.get(edge.child) ?? 0) + 1);
  }

  const components = buildComponentMap(nodeOrder, effectiveEdges).sort(
    (a, b) => {
      const firstA = Math.min(
        ...a.map((node) => nodeOrderIndex.get(node) ?? Number.MAX_SAFE_INTEGER),
      );
      const firstB = Math.min(
        ...b.map((node) => nodeOrderIndex.get(node) ?? Number.MAX_SAFE_INTEGER),
      );
      return firstA - firstB;
    },
  );

  const hierarchies: Hierarchy[] = [];
  let totalTrees = 0;
  let totalCycles = 0;
  let largestTreeRoot = "";
  let largestDepth = 0;

  for (const component of components) {
    const componentSet = new Set(component);
    const roots = component
      .filter((node) => (indegree.get(node) ?? 0) === 0)
      .sort();

    const root = roots.length > 0 ? roots[0] : [...component].sort()[0];

    const isCyclic = hasCycleInComponent(component, adjacency);

    if (isCyclic) {
      hierarchies.push({
        root,
        tree: {},
        has_cycle: true,
      });
      totalCycles += 1;
      continue;
    }

    const componentAdjacency = new Map<string, string[]>();
    for (const node of componentSet) {
      const children = (adjacency.get(node) ?? []).filter((child) =>
        componentSet.has(child),
      );
      componentAdjacency.set(node, children);
    }

    const depth = calculateDepth(root, componentAdjacency);
    const tree = buildTree(root, componentAdjacency);

    hierarchies.push({
      root,
      tree,
      depth,
    });

    totalTrees += 1;

    const shouldReplaceLargest =
      depth > largestDepth ||
      (depth === largestDepth &&
        (largestTreeRoot === "" || root < largestTreeRoot));

    if (shouldReplaceLargest) {
      largestDepth = depth;
      largestTreeRoot = root;
    }
  }

  return {
    user_id: USER_ID,
    email_id: EMAIL_ID,
    college_roll_number: COLLEGE_ROLL_NUMBER,
    hierarchies,
    invalid_entries: invalidEntries,
    duplicate_edges: duplicateEdges,
    summary: {
      total_trees: totalTrees,
      total_cycles: totalCycles,
      largest_tree_root: largestTreeRoot,
    },
  };
}
