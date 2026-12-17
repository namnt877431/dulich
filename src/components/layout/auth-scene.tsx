import { BayScene } from "@/components/scene/bay-scene";

/** Trang đăng nhập / đăng ký: nhìn bình minh qua ô cửa sổ máy bay, biểu mẫu nằm trên mặt kính. */
export function AuthScene({
  tagline,
  title,
  children,
}: {
  tagline: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-dvh content-center items-center gap-6 px-4 py-8 lg:grid-cols-2 lg:gap-0 lg:px-0">
      <BayScene variant="auth" />
      <div className="text-center lg:justify-self-end lg:pr-[6vw] lg:text-left">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon.svg" alt="" className="mx-auto mb-3 size-16 drop-shadow-md lg:mx-0 lg:mb-6 lg:size-24" />
        <p className="brutal-heading text-3xl leading-[0.98] sm:text-6xl lg:text-8xl">
          Du Lịch <br className="hidden lg:block" />
          Zi Zu
        </p>
        <p className="mx-auto mt-3 hidden max-w-sm text-xl text-[#123640]/90 sm:block lg:mx-0 lg:mt-5">
          {tagline}
        </p>
      </div>
      <div className="porthole mx-auto w-full max-w-[27rem]">
        <div className="porthole-pane">
          <h1 className="brutal-heading mb-5 text-center text-2xl sm:text-3xl">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
