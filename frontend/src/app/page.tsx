// app/page.tsx
export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <div className="flex flex-col items-center">
        <h1 className="text-4xl font-bold text-blue-500">
          Your connection to <code>embed.yaply.chat</code> is fine.
        </h1>
        <h2 className="text-xl font-bold text-blue-500 mt-4">
          If you&apos;re here because of troubleshooting, then proceed to the next step.
        </h2>
      </div>
    </div>
  );
}