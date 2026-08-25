import Image from "next/image";
import Link from "next/link";

export default function EmptyCourses({
  title = "Courses are being updated",
}: {
  title?: string;
}) {
  return (
    <div className="text-center">
      <h2 className="font-display text-2xl font-semibold text-neutral-950 md:text-3xl">
        {title}
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-neutral-500">
        Please{" "}
        <Link href="/contact" className="font-semibold text-orange-700 hover:underline">
          contact CITN Institute
        </Link>{" "}
        for current computer courses in Asola Fatehpur Beri, South Delhi.
      </p>
      <div className="mt-8 overflow-hidden border border-neutral-200 bg-white">
        <div className="hidden sm:block">
          <Image
            src="/HomeBanner/222.png"
            width={1200}
            height={300}
            alt="CITN Institute computer courses"
            className="h-auto w-full object-cover"
          />
        </div>
        <div className="block sm:hidden">
          <Image
            src="/HomeBanner/mob2.png"
            width={600}
            height={300}
            alt="CITN Institute computer courses"
            className="h-auto w-full object-cover"
          />
        </div>
      </div>
      <Link href="/contact" className="btn-primary mt-8">
        Contact for courses
      </Link>
    </div>
  );
}
