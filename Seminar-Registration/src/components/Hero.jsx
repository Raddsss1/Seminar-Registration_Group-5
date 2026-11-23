
export default function Hero() {
  const heroArray = [
    { title: "Free seminars" },
    { title: "For attendees" },
    { title: "For organizers" },
  ];


  return (
    <section
      id="top"
      className="relative min-h-screen flex items-center justify-center pt-24 pb-12"
    >
      {/* ROOT DIV */}
      <div className="relative p-8 max-w-7xl w-full mx-auto flex flex-col items-center justify-center text-center group">
        <div className="w-full rounded-xl py-12 sm:py-20">
          {/* HERO ITEMS */}
          <div className="flex flex-wrap items-center justify-center gap-3 mt-2 mb-10 slide-in-from-top duration-500">
            {heroArray.map((item, index) => (
              <div
                key={index}
                className="bg-transparent border border-indigo-400/40 px-4 py-2 rounded-2xl shadow-md transition-all duration-500 ease-out hover:bg-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/20 hover:-translate-y-2 "
              >
                <span className="text-sm text-indigo-300">{item.title}</span>
              </div>
            ))}
          </div>
          {/* HEADER */}
          <div className="flex flex-col items-center justify-center gap-4 mt-2 mb-10 slide-in-from-top duration-700">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white">
              All the seminars you need, in one place
            </h1>
            <p className="text-md md:text-lg lg:text-2xl text-gray-300 max-w-2xl">
              Find free seminars, reserve a seat, or publish your next session.
            </p>
          </div>
          {/* BUTTONS */}
          <div className="flex flex-col md:flex-row items-center justify-center gap-4 mt-6 slide-in-from-top duration-1000">
            <a
              href="#seminars"
              className="bg-indigo-600 hover:bg-indigo-800 text-white font-medium p-4 py-2 px-4 rounded-lg border border-indigo-400 hover:border-indigo-500 hover:-translate-y-2 transition-all duration-500"
            >
              Browse Seminars
            </a>
            <a
              href="#how-it-works"
              className="bg-transparent border border-indigo-400/40 px-4 py-2 rounded-lg transition-all duration-500 ease-out hover:bg-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/20 hover:-translate-y-2"
            >
              Learn More
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
