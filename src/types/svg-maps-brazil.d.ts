declare module '@svg-maps/brazil' {
  export interface BrazilSvgLocation {
    id: string;
    name: string;
    path: string;
  }
  export interface BrazilSvgMapData {
    label: string;
    viewBox: string;
    locations: BrazilSvgLocation[];
  }
  const brazilMap: BrazilSvgMapData;
  export default brazilMap;
}
