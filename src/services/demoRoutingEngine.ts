export type DemoNodeKind =
  | 'town'
  | 'village'
  | 'shelter'
  | 'hospital'
  | 'relief'
  | 'junction';

export interface DemoRoadNode {
  id: string;
  name: string;
  nameOr: string;
  kind: DemoNodeKind;
  x: number; // SVG 0..1000
  y: number; // SVG 0..720
  latitude: number;
  longitude: number;
}

export interface DemoRoadEdge {
  id: string;
  from: string;
  to: string;
  roadName: string;
  roadNameOr: string;
  roadType: 'highway' | 'town' | 'village' | 'bridge';
  distanceKm: number;
  minutes: number;
  bridgeName?: string;
  bridgeNameOr?: string;
}

export type ObstacleType =
  | 'flooded_road'
  | 'bridge_unavailable'
  | 'fallen_tree'
  | 'electric_pole'
  | 'road_blocked'
  | 'waterlogging';

export interface DemoRoadObstacle {
  id: string;
  edgeId: string;
  type: ObstacleType;
  title: string;
  titleOr: string;
  location: string;
  locationOr: string;
  severity: 'high' | 'medium' | 'low';
  blocksRoute: boolean;
  reportedAt: string;
  x: number;
  y: number;
}

export interface ComputedPath {
  nodeIds: string[];
  edgeIds: string[];
  totalDistanceKm: number;
  totalMinutes: number;
  roadNames: string[];
  bridgesCrossed: string[];
  obstacles: DemoRoadObstacle[];
}

export interface RouteCalculationResult {
  startNode: DemoRoadNode;
  endNode: DemoRoadNode;
  primaryRoute: ComputedPath | null;
  alternativeRoute: ComputedPath | null;
  condition: 'CLEAR' | 'CAUTION' | 'BLOCKED';
  noAlternativeAvailable: boolean;
}

export const DEMO_ROAD_NODES: DemoRoadNode[] = [
  {
    id: 'bhubaneswar',
    name: 'Bhubaneswar (Capital Hub)',
    nameOr: 'ଭୁବନେଶ୍ୱର (ରାଜଧାନୀ)',
    kind: 'town',
    x: 150,
    y: 120,
    latitude: 20.2961,
    longitude: 85.8245,
  },
  {
    id: 'shelter-bjb',
    name: 'BJB Nagar Cyclone Shelter',
    nameOr: 'ବିଜେବି ନଗର ବାତ୍ୟା ଆଶ୍ରୟସ୍ଥଳୀ',
    kind: 'shelter',
    x: 210,
    y: 175,
    latitude: 20.2528,
    longitude: 85.8396,
  },
  {
    id: 'pipili',
    name: 'Pipili Town',
    nameOr: 'ପିପିଲି ସହର',
    kind: 'town',
    x: 290,
    y: 280,
    latitude: 20.112,
    longitude: 85.833,
  },
  {
    id: 'hospital-pipili',
    name: 'Pipili CHC Hospital',
    nameOr: 'ପିପିଲି ସରକାରୀ ଡାକ୍ତରଖାନା',
    kind: 'hospital',
    x: 245,
    y: 350,
    latitude: 20.08,
    longitude: 85.81,
  },
  {
    id: 'puri',
    name: 'Puri Town & District HQ',
    nameOr: 'ପୁରୀ ସହର (ଜିଲ୍ଲା ମୁଖ୍ୟାଳୟ)',
    kind: 'town',
    x: 240,
    y: 590,
    latitude: 19.8135,
    longitude: 85.8312,
  },
  {
    id: 'relief-puri',
    name: 'Puri Central Relief Center',
    nameOr: 'ପୁରୀ କେନ୍ଦ୍ରୀୟ ରିଲିଫ୍ କେନ୍ଦ୍ର',
    kind: 'relief',
    x: 340,
    y: 560,
    latitude: 19.825,
    longitude: 85.88,
  },
  {
    id: 'nimapada',
    name: 'Nimapada Junction',
    nameOr: 'ନିମାପଡ଼ା ଛକ',
    kind: 'junction',
    x: 470,
    y: 240,
    latitude: 20.0581,
    longitude: 86.0085,
  },
  {
    id: 'gop',
    name: 'Gop Village Center',
    nameOr: 'ଗୋପ ଗ୍ରାମ କେନ୍ଦ୍ର',
    kind: 'village',
    x: 560,
    y: 390,
    latitude: 19.99,
    longitude: 86.02,
  },
  {
    id: 'shelter-konark',
    name: 'Konark Cyclone Shelter',
    nameOr: 'କୋଣାର୍କ ବାତ୍ୟା ଆଶ୍ରୟସ୍ଥଳୀ',
    kind: 'shelter',
    x: 610,
    y: 575,
    latitude: 19.8876,
    longitude: 86.0945,
  },
  {
    id: 'cuttack',
    name: 'Cuttack Relief Hub',
    nameOr: 'କଟକ ରିଲିଫ୍ କେନ୍ଦ୍ର',
    kind: 'relief',
    x: 510,
    y: 95,
    latitude: 20.4625,
    longitude: 85.883,
  },
  {
    id: 'kendrapara',
    name: 'Kendrapara Town',
    nameOr: 'କେନ୍ଦ୍ରାପଡ଼ା ସହର',
    kind: 'town',
    x: 780,
    y: 160,
    latitude: 20.5,
    longitude: 86.42,
  },
  {
    id: 'shelter-rajnagar',
    name: 'Rajnagar Coastal Shelter',
    nameOr: 'ରାଜନଗର ଉପକୂଳ ଆଶ୍ରୟସ୍ଥଳୀ',
    kind: 'shelter',
    x: 840,
    y: 320,
    latitude: 20.5702,
    longitude: 86.8172,
  },
  {
    id: 'satabhaya',
    name: 'Satabhaya Coastal Village',
    nameOr: 'ସାତଭାୟା ଉପକୂଳ ଗ୍ରାମ',
    kind: 'village',
    x: 910,
    y: 480,
    latitude: 20.62,
    longitude: 86.92,
  },
];

export const DEMO_ROAD_EDGES: DemoRoadEdge[] = [
  {
    id: 'e-bbsr-bjb',
    from: 'bhubaneswar',
    to: 'shelter-bjb',
    roadName: 'Lewis Road',
    roadNameOr: 'ଲୁଇସ୍ ରୋଡ୍',
    roadType: 'town',
    distanceKm: 4.2,
    minutes: 10,
  },
  {
    id: 'e-bjb-pipili',
    from: 'shelter-bjb',
    to: 'pipili',
    roadName: 'NH-316 Bhubaneswar–Puri Hwy',
    roadNameOr: 'NH-316 ଭୁବନେଶ୍ୱର–ପୁରୀ ରାଜପଥ',
    roadType: 'highway',
    distanceKm: 16.5,
    minutes: 24,
  },
  {
    id: 'e-pipili-hosp',
    from: 'pipili',
    to: 'hospital-pipili',
    roadName: 'Hospital Link Road',
    roadNameOr: 'ଡାକ୍ତରଖାନା ଲିଙ୍କ୍ ରୋଡ୍',
    roadType: 'town',
    distanceKm: 3.1,
    minutes: 8,
  },
  {
    id: 'e-hosp-puri',
    from: 'hospital-pipili',
    to: 'puri',
    roadName: 'NH-316 Southern Stretch',
    roadNameOr: 'NH-316 ଦକ୍ଷିଣ ରାଜପଥ',
    roadType: 'highway',
    distanceKm: 28.4,
    minutes: 38,
  },
  {
    id: 'e-puri-relief',
    from: 'puri',
    to: 'relief-puri',
    roadName: 'Grand Road – Chakra Tirtha',
    roadNameOr: 'ବଡ଼ଦାଣ୍ଡ – ଚକ୍ରତୀର୍ଥ ରୋଡ୍',
    roadType: 'town',
    distanceKm: 4.8,
    minutes: 12,
  },
  {
    id: 'e-relief-konark',
    from: 'relief-puri',
    to: 'shelter-konark',
    roadName: 'Puri–Konark Marine Drive',
    roadNameOr: 'ପୁରୀ–କୋଣାର୍କ ମେରାଇନ୍ ଡ୍ରାଇଭ୍',
    roadType: 'bridge',
    distanceKm: 31.0,
    minutes: 42,
    bridgeName: 'Kushabhadra River Bridge',
    bridgeNameOr: 'କୁଶଭଦ୍ରା ନଦୀ ପୋଲ',
  },
  {
    id: 'e-pipili-nimapada',
    from: 'pipili',
    to: 'nimapada',
    roadName: 'Pipili–Nimapada State Hwy',
    roadNameOr: 'ପିପିଲି–ନିମାପଡ଼ା ରାଜ୍ୟ ରାଜପଥ',
    roadType: 'highway',
    distanceKm: 19.2,
    minutes: 28,
  },
  {
    id: 'e-nimapada-gop',
    from: 'nimapada',
    to: 'gop',
    roadName: 'Kushabhadra River Road',
    roadNameOr: 'କୁଶଭଦ୍ରା ନଦୀ କୂଳ ରାସ୍ତା',
    roadType: 'village',
    distanceKm: 14.5,
    minutes: 25,
  },
  {
    id: 'e-gop-konark',
    from: 'gop',
    to: 'shelter-konark',
    roadName: 'Gop–Konark Road',
    roadNameOr: 'ଗୋପ–କୋଣାର୍କ ରାସ୍ତା',
    roadType: 'bridge',
    distanceKm: 12.0,
    minutes: 19,
    bridgeName: 'Devi Canal Bridge',
    bridgeNameOr: 'ଦେବୀ କେନାଲ ପୋଲ',
  },
  {
    id: 'e-gop-relief',
    from: 'gop',
    to: 'relief-puri',
    roadName: 'Gop–Balighai Bypass',
    roadNameOr: 'ଗୋପ–ବାଲିଘାଇ ବାଇପାସ୍',
    roadType: 'town',
    distanceKm: 22.0,
    minutes: 32,
  },
  {
    id: 'e-bbsr-cuttack',
    from: 'bhubaneswar',
    to: 'cuttack',
    roadName: 'NH-16 Capital Ring Highway',
    roadNameOr: 'NH-16 ରାଜଧାନୀ–କଟକ ରାଜପଥ',
    roadType: 'highway',
    distanceKm: 24.0,
    minutes: 30,
  },
  {
    id: 'e-cuttack-nimapada',
    from: 'cuttack',
    to: 'nimapada',
    roadName: 'Kandarpur–Nimapada Road',
    roadNameOr: 'କନ୍ଦରପୁର–ନିମାପଡ଼ା ରାସ୍ତା',
    roadType: 'town',
    distanceKm: 29.0,
    minutes: 40,
  },
  {
    id: 'e-cuttack-kendrapara',
    from: 'cuttack',
    to: 'kendrapara',
    roadName: 'NH-53 Delta Corridor',
    roadNameOr: 'NH-53 ଡେଲ୍ଟା ରାଜପଥ',
    roadType: 'bridge',
    distanceKm: 44.0,
    minutes: 55,
    bridgeName: 'Mahanadi Delta Bridge',
    bridgeNameOr: 'ମହାନଦୀ ଡେଲ୍ଟା ପୋଲ',
  },
  {
    id: 'e-kendrapara-rajnagar',
    from: 'kendrapara',
    to: 'shelter-rajnagar',
    roadName: 'Rajnagar Coastal Highway',
    roadNameOr: 'ରାଜନଗର ଉପକୂଳ ରାଜପଥ',
    roadType: 'town',
    distanceKm: 32.0,
    minutes: 45,
  },
  {
    id: 'e-rajnagar-satabhaya',
    from: 'shelter-rajnagar',
    to: 'satabhaya',
    roadName: 'Satabhaya Creek Bridge Road',
    roadNameOr: 'ସାତଭାୟା ଖାଡ଼ି ପୋଲ ରାସ୍ତା',
    roadType: 'bridge',
    distanceKm: 18.0,
    minutes: 30,
    bridgeName: 'Satabhaya Creek Bridge',
    bridgeNameOr: 'ସାତଭାୟା ଖାଡ଼ି ପୋଲ',
  },
];

/**
 * Simulated road obstacles kept strictly separate from the road network graph.
 * All entries are DEMO DATA — NOT LIVE REPORTS.
 */
export const DEMO_ROAD_OBSTACLES: DemoRoadObstacle[] = [
  {
    id: 'obs-flood-gop',
    edgeId: 'e-nimapada-gop',
    type: 'flooded_road',
    title: 'Flooded Road (Demo)',
    titleOr: 'ଜଳମଗ୍ନ ରାସ୍ତା (ନମୁନା)',
    location: 'Kushabhadra River Crossing',
    locationOr: 'କୁଶଭଦ୍ରା ନଦୀ ପାର',
    severity: 'high',
    blocksRoute: true,
    reportedAt: '2026-11-26 09:15 (DEMO)',
    x: 515,
    y: 315,
  },
  {
    id: 'obs-bridge-marine',
    edgeId: 'e-relief-konark',
    type: 'bridge_unavailable',
    title: 'Bridge Approach Submerged (Demo)',
    titleOr: 'ପୋଲ ରାସ୍ତା ଜଳମଗ୍ନ (ନମୁନା)',
    location: 'Kushabhadra River Bridge',
    locationOr: 'କୁଶଭଦ୍ରା ନଦୀ ପୋଲ',
    severity: 'high',
    blocksRoute: true,
    reportedAt: '2026-11-26 09:40 (DEMO)',
    x: 475,
    y: 568,
  },
  {
    id: 'obs-tree-cuttack',
    edgeId: 'e-cuttack-nimapada',
    type: 'fallen_tree',
    title: 'Fallen Tree Obstruction (Demo)',
    titleOr: 'ରାସ୍ତାରେ ପଡ଼ିଥିବା ଗଛ (ନମୁନା)',
    location: 'Kandarpur Market Stretch',
    locationOr: 'କନ୍ଦରପୁର ବଜାର ନିକଟ',
    severity: 'medium',
    blocksRoute: false,
    reportedAt: '2026-11-26 10:05 (DEMO)',
    x: 490,
    y: 168,
  },
  {
    id: 'obs-bridge-satabhaya',
    edgeId: 'e-rajnagar-satabhaya',
    type: 'bridge_unavailable',
    title: 'Bridge Unavailable (Demo)',
    titleOr: 'ପୋଲ ବନ୍ଦ ଅଛି (ନମୁନା)',
    location: 'Satabhaya Creek Bridge',
    locationOr: 'ସାତଭାୟା ଖାଡ଼ି ପୋଲ',
    severity: 'high',
    blocksRoute: true,
    reportedAt: '2026-11-26 08:50 (DEMO)',
    x: 875,
    y: 400,
  },
];

function runDijkstra(
  startId: string,
  endId: string,
  avoidBlockedEdges: boolean,
  language: 'en' | 'or'
): ComputedPath | null {
  const blockedIds = new Set(
    DEMO_ROAD_OBSTACLES.filter((o) => o.blocksRoute).map((o) => o.edgeId)
  );

  const dist = new Map<string, number>();
  const prevNode = new Map<string, string>();
  const prevEdge = new Map<string, DemoRoadEdge>();
  const unvisited = new Set(DEMO_ROAD_NODES.map((n) => n.id));

  for (const id of unvisited) dist.set(id, Infinity);
  dist.set(startId, 0);

  while (unvisited.size > 0) {
    let current: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        current = id;
      }
    }
    if (!current || best === Infinity) break;
    if (current === endId) break;
    unvisited.delete(current);

    for (const edge of DEMO_ROAD_EDGES) {
      if (avoidBlockedEdges && blockedIds.has(edge.id)) continue;
      const neighbor =
        edge.from === current ? edge.to : edge.to === current ? edge.from : null;
      if (!neighbor || !unvisited.has(neighbor)) continue;

      const alt = best + edge.distanceKm;
      if (alt < (dist.get(neighbor) ?? Infinity)) {
        dist.set(neighbor, alt);
        prevNode.set(neighbor, current);
        prevEdge.set(neighbor, edge);
      }
    }
  }

  if ((dist.get(endId) ?? Infinity) === Infinity) {
    return null;
  }

  const nodeIds: string[] = [];
  const edgeIds: string[] = [];
  const roadNames: string[] = [];
  const bridgesCrossed: string[] = [];
  const obstacles: DemoRoadObstacle[] = [];

  let curr: string | undefined = endId;
  while (curr) {
    nodeIds.unshift(curr);
    const edge = prevEdge.get(curr);
    if (edge) {
      edgeIds.unshift(edge.id);
      roadNames.unshift(language === 'or' ? edge.roadNameOr : edge.roadName);
      if (edge.bridgeName) {
        bridgesCrossed.unshift(
          language === 'or' ? edge.bridgeNameOr || edge.bridgeName : edge.bridgeName
        );
      }
      for (const obs of DEMO_ROAD_OBSTACLES) {
        if (obs.edgeId === edge.id) obstacles.unshift(obs);
      }
    }
    curr = prevNode.get(curr);
  }

  let totalDistanceKm = 0;
  let totalMinutes = 0;
  for (const eid of edgeIds) {
    const edge = DEMO_ROAD_EDGES.find((e) => e.id === eid);
    if (edge) {
      totalDistanceKm += edge.distanceKm;
      totalMinutes += edge.minutes;
    }
  }

  return {
    nodeIds,
    edgeIds,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    totalMinutes,
    roadNames,
    bridgesCrossed,
    obstacles,
  };
}

export function calculateDemoRoute(
  startId: string,
  endId: string,
  language: 'en' | 'or'
): RouteCalculationResult | null {
  const startNode = DEMO_ROAD_NODES.find((n) => n.id === startId);
  const endNode = DEMO_ROAD_NODES.find((n) => n.id === endId);
  if (!startNode || !endNode) return null;

  const primaryRoute = runDijkstra(startId, endId, false, language);
  if (!primaryRoute) {
    return {
      startNode,
      endNode,
      primaryRoute: null,
      alternativeRoute: null,
      condition: 'BLOCKED',
      noAlternativeAvailable: true,
    };
  }

  const hasBlockingObstacle = primaryRoute.obstacles.some((o) => o.blocksRoute);
  const hasCautionObstacle = primaryRoute.obstacles.length > 0 && !hasBlockingObstacle;

  if (!hasBlockingObstacle) {
    return {
      startNode,
      endNode,
      primaryRoute,
      alternativeRoute: null,
      condition: hasCautionObstacle ? 'CAUTION' : 'CLEAR',
      noAlternativeAvailable: false,
    };
  }

  const alternativeRoute = runDijkstra(startId, endId, true, language);
  return {
    startNode,
    endNode,
    primaryRoute,
    alternativeRoute,
    condition: 'BLOCKED',
    noAlternativeAvailable: alternativeRoute === null,
  };
}

export function findNearestDemoNode(lat: number, lon: number): DemoRoadNode {
  let best = DEMO_ROAD_NODES[0];
  let bestDist = Infinity;
  for (const node of DEMO_ROAD_NODES) {
    const d = Math.hypot(node.latitude - lat, node.longitude - lon);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}
