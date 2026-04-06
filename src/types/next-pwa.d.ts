declare module "next-pwa" {
  // next-pwa không ship type đầy đủ trong một số phiên bản
  // nên ta khai báo kiểu đơn giản để TS không báo lỗi.
  const withPWA: (options: any) => (nextConfig: any) => any;
  export default withPWA;
}

