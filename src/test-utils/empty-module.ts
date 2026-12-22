/** Stands in for build-time modules in tests; see route-modules.ts. */
const EmptyComponent = () => null;

export default EmptyComponent;

const font = () => ({ variable: "" });

export { font as Inter, font as Montserrat, font as Noto_Sans_KR };
