"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Users,
  Award,
  BookOpen,
  Shield,
  Calendar,
  Star,
  Target,
  Eye,
  Lightbulb,
  GraduationCap,
  Trophy,
  CheckCircle,
  MapPin,
  Clock,
  HeartHandshake,
} from "lucide-react";
import Link from "next/link";

// Animation Variants
const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0 },
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

// ================= HERO SECTION ===================
function AboutHero() {
  return (
    <section
      id="about"
      className="relative w-full bg-gradient-to-br from-white via-amber-50/20 to-white"
    >
      {/* Background Pattern */}
      <div className="absolute inset-0 bg-grid-slate-100/50 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))]" />
      
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-20 pb-24 mt-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ duration: 0.7 }}
            className="space-y-6"
          >
           

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 leading-tight">
              Empowering Students{" "}
              <span className="text-amber-600 block">Since 2006</span>
            </h1>

            <p className="text-lg sm:text-xl text-gray-600 leading-relaxed max-w-2xl">
              CITN is a premier institute in Delhi focused on providing
              affordable, practical and job-oriented education in computers,
              academics and professional skills.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <Link href={"/courses"}>
              <Button 
                size="lg" 
                className="bg-amber-600 hover:bg-amber-700 text-white px-8 py-6 text-base font-medium shadow-lg hover:shadow-xl transition-all"
                >
                Explore Courses
                <BookOpen className="ml-2 w-5 h-5" />
              </Button>
                  </Link>
<Link href={"/contact"}>
              <Button
                variant="outline"
                size="lg"
                className="border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-amber-400 px-8 py-6 text-base font-medium"
                >
                Contact Us
              </Button>
                  </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-8">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-green-100 text-green-600">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">98% Success</p>
                  <p className="text-sm text-gray-500">Rate</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-100 text-blue-600">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">1000+</p>
                  <p className="text-sm text-gray-500">Students</p>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="relative"
          >
            <div className="relative">
              <Image
                src="/logo2.png"
                alt="CITN Logo"
                width={400}
                height={400}
                className="w-full max-w-md mx-auto"
              />
              
             
            </div>
            
            
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ================= STATS ===================
function Stats() {
  const stats = [
    { label: "Years Experience", value: "18+", icon: Calendar, color: "bg-amber-100 text-amber-600" },
    { label: "Students Trained", value: "1000+", icon: Users, color: "bg-blue-100 text-blue-600" },
    { label: "Courses Offered", value: "25+", icon: BookOpen, color: "bg-green-100 text-green-600" },
    { label: "Success Rate", value: "98%", icon: Trophy, color: "bg-purple-100 text-purple-600" },
  ];

  return (
    <section className="py-16 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8"
        >
          {stats.map((stat, i) => (
            <motion.div
              key={i}
              variants={fadeUp}
              className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow duration-300"
            >
              <div className={`inline-flex p-3 rounded-xl ${stat.color} mb-4`}>
                <stat.icon className="w-6 h-6" />
              </div>
              <h3 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-2">{stat.value}</h3>
              <p className="text-gray-600 font-medium">{stat.label}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

// ================= CORE CONCEPTS ===================
function CoreConcepts() {
  const concepts = [
    {
      title: "Practical Learning",
      icon: Lightbulb,
      desc: "Hands-on training with real-world projects and industry-relevant assignments.",
      color: "text-amber-600 bg-amber-50"
    },
    {
      title: "Expert Faculty",
      icon: Users,
      desc: "Highly experienced and supportive teachers with industry expertise.",
      color: "text-blue-600 bg-blue-50"
    },
    {
      title: "Career Focus",
      icon: Target,
      desc: "Job-oriented programs designed for better placement opportunities.",
      color: "text-green-600 bg-green-50"
    },
    {
      title: "Trusted System",
      icon: Shield,
      desc: "Ethical and transparent education model with proven results.",
      color: "text-purple-600 bg-purple-50"
    },
  ];

  return (
    <section className="py-16 bg-gray-50/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial="hidden"
          whileInView="visible"
          variants={fadeUp}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            Our Core Concepts
          </h2>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto">
            Building a strong foundation for your career success
          </p>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8"
        >
          {concepts.map((concept, i) => (
            <motion.div
              key={i}
              variants={fadeUp}
              className="group bg-white p-6 lg:p-8 rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
            >
              <div className={`inline-flex p-3 rounded-xl ${concept.color.split(' ')[1]} mb-6`}>
                <concept.icon className={`w-6 h-6 ${concept.color.split(' ')[0]}`} />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">{concept.title}</h3>
              <p className="text-gray-600 leading-relaxed">{concept.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

// ================= MISSION & VISION ===================
function MissionVision() {
  return (
    <section className="py-16 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial="hidden"
          whileInView="visible"
          variants={fadeUp}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            Mission & Vision
          </h2>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto">
            Guiding principles that drive our educational excellence
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 max-w-6xl mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            variants={fadeUp}
            viewport={{ once: true }}
            className="relative group"
          >
            <Card className="border-gray-100 shadow-lg hover:shadow-xl transition-shadow duration-300 h-full">
              <CardContent className="p-8 lg:p-10">
                <div className="flex items-start gap-4 mb-6">
                  <div className="p-3 rounded-xl bg-blue-50 text-blue-600">
                    <Eye className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900">Our Vision</h3>
                    <div className="w-16 h-1 bg-blue-500 mt-2"></div>
                  </div>
                </div>
                <p className="text-gray-700 text-lg leading-relaxed">
                  To build a skilled and educated youth community through affordable and 
                  high-quality education, creating opportunities for personal and professional 
                  growth in the digital era.
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            variants={fadeUp}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="relative group"
          >
            <Card className="border-gray-100 shadow-lg hover:shadow-xl transition-shadow duration-300 h-full">
              <CardContent className="p-8 lg:p-10">
                <div className="flex items-start gap-4 mb-6">
                  <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
                    <Target className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900">Our Mission</h3>
                    <div className="w-16 h-1 bg-amber-500 mt-2"></div>
                  </div>
                </div>
                <p className="text-gray-700 text-lg leading-relaxed">
                  Provide practical education and technical skills to help students achieve 
                  career success through industry-relevant training, personalized guidance, 
                  and continuous support.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ================= FOUNDER MESSAGE ===================
function FounderMessage() {
  return (
    <section className="py-16 bg-gradient-to-r from-white via-amber-50/30 to-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial="hidden"
          whileInView="visible"
          variants={fadeUp}
          viewport={{ once: true }}
          className="bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100"
        >
          <div className="grid lg:grid-cols-3 gap-0">
            <div className="lg:col-span-2 p-8 lg:p-12">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-100 text-amber-700 text-sm font-medium mb-6">
                <HeartHandshake className="w-4 h-4" />
                <span>Message from Center Head</span>
              </div>
              
              <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-6">
                Words from Our <span className="text-amber-600">Center Head</span>
              </h2>
              
              <blockquote className="text-xl lg:text-2xl text-gray-700 italic leading-relaxed mb-8 border-l-4 border-amber-500 pl-6">
                "Education should create skills, confidence and a better future. 
                Our focus is to empower every student with practical knowledge that 
                transforms their career aspirations into reality."
              </blockquote>
              
              <div className="space-y-2">
                <h4 className="font-bold text-xl text-gray-900">Mr. Sharad Kumar Singh</h4>
                <p className="text-gray-600">Center Head – 20+ Years Experience</p>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <div className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" />
                    <span>Delhi, Asola Fatehpur Beri</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    <span>Since 2006</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="relative bg-gradient-to-br from-amber-50 to-white p-8 lg:p-12 flex items-center justify-center">
              <div className="relative">
                <Image
                  src="/center-head.png"
                  alt="Founder"
                  width={320}
                  height={320}
                  className="rounded-2xl shadow-lg"
                />
                <div className="absolute -bottom-4 -right-4 w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center">
                  <Award className="w-10 h-10 text-amber-600" />
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ================= FACULTY ===================
function Faculty() {
  const teachers = [
    {
      title: "Expert Trainers",
      desc: "Industry professionals with years of practical experience",
      icon: GraduationCap,
      color: "bg-blue-50 text-blue-600"
    },
    {
      title: "Certified Mentors",
      desc: "Qualified instructors with industry-recognized certifications",
      icon: Award,
      color: "bg-green-50 text-green-600"
    },
    {
      title: "Academic Guides",
      desc: "Dedicated mentors focused on individual student success",
      icon: Users,
      color: "bg-amber-50 text-amber-600"
    },
  ];

  return (
    <section className="py-16 bg-gray-50/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial="hidden"
          whileInView="visible"
          variants={fadeUp}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            Our Faculty
          </h2>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto">
            Learn from the best in the industry
          </p>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid md:grid-cols-3 gap-6 lg:gap-8"
        >
          {teachers.map((teacher, i) => (
            <motion.div
              key={i}
              variants={fadeUp}
              className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
            >
              <div className={`inline-flex p-3 rounded-xl ${teacher.color.split(' ')[0]} mb-6`}>
                <teacher.icon className={`w-8 h-8 ${teacher.color.split(' ')[1]}`} />
              </div>
              <h4 className="text-xl font-bold text-gray-900 mb-3">{teacher.title}</h4>
              <p className="text-gray-600 leading-relaxed">{teacher.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

// ================= ACHIEVEMENTS ===================
function Achievements() {
  const list = [
    "Thousands of Successful Students",
    "Recognized Certifications",
    "Top Rated Institute in Asola Fatehpur Beri",
    "18+ Years of Excellence",
    "Industry-Relevant Curriculum",
    "Personalized Attention",
  ];

  return (
    <section className="py-16 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <motion.div
            initial="hidden"
            whileInView="visible"
            variants={fadeUp}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-6">
              Our <span className="text-amber-600">Achievements</span>
            </h2>
            <p className="text-lg text-gray-600 mb-8 leading-relaxed">
              For over 18 years, we have been transforming lives through quality 
              education and skill development.
            </p>
            
            <div className="grid grid-cols-2 gap-4">
              {list.slice(0, 4).map((achievement, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <span className="text-gray-700 font-medium">{achievement}</span>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            variants={fadeUp}
            transition={{ delay: 0.2 }}
            viewport={{ once: true }}
            className="relative"
          >
            <div className="bg-gradient-to-br from-amber-50 to-white rounded-2xl p-8 lg:p-12 border border-amber-100">
              <div className="space-y-6">
                {list.map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    viewport={{ once: true }}
                    className="flex items-center gap-4"
                  >
                    <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center font-bold">
                      {i + 1}
                    </div>
                    <span className="text-gray-700 font-medium">{item}</span>
                  </motion.div>
                ))}
              </div>
              
              {/* Decorative element */}
              <div className="absolute -top-4 -right-4 w-24 h-24 bg-amber-100 rounded-full -z-10" />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ================= GALLERY ===================
function Gallery() {
  const galleryImages = [
    { src: "/gallery/classroom1.jpg", alt: "Modern Classroom" },
    { src: "/gallery/lab.jpg", alt: "Computer Lab" },
    { src: "/gallery/event.jpg", alt: "Campus Event" },
  ];

  return (
    <section className="py-16 bg-gray-50/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial="hidden"
          whileInView="visible"
          variants={fadeUp}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            Campus Gallery
          </h2>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto">
            Explore our state-of-the-art facilities and vibrant campus life
          </p>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid md:grid-cols-3 gap-6 lg:gap-8"
        >
          {galleryImages.map((image, i) => (
            <motion.div
              key={i}
              variants={fadeUp}
              className="group relative overflow-hidden rounded-2xl bg-white shadow-lg hover:shadow-xl transition-shadow duration-300"
            >
              <div className="aspect-[4/3] relative overflow-hidden">
                <Image
                  src={image.src}
                  alt={image.alt}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </div>
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white transform translate-y-full group-hover:translate-y-0 transition-transform duration-300">
                <p className="font-semibold">{image.alt}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-12"
        >
          <Button
            variant="outline"
            className="border-gray-300 text-gray-700 hover:bg-white hover:border-amber-400 px-8 py-6"
          >
            View More Photos
          </Button>
        </motion.div>
      </div>
    </section>
  );
}

// ================= CTA SECTION ===================
function CTA() {
  return (
    <section className="py-16 bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial="hidden"
          whileInView="visible"
          variants={fadeUp}
          viewport={{ once: true }}
          className="bg-gradient-to-r from-amber-50 to-blue-50 rounded-3xl p-8 lg:p-12 border border-amber-100"
        >
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-6">
            Ready to Start Your Learning Journey?
          </h2>
          <p className="text-lg text-gray-600 mb-8 max-w-2xl mx-auto">
            Join hundreds of successful students who have transformed their careers with our programs.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              size="lg" 
              className="bg-amber-600 hover:bg-amber-700 text-white px-8 py-6 text-base font-medium"
            >
              Enroll Now
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="border-gray-300 text-gray-700 hover:bg-white hover:border-amber-400 px-8 py-6"
            >
              Schedule a Visit
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ================= MAIN PAGE ===================
export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white">
      <AboutHero />
      <Stats />
      <CoreConcepts />
      <MissionVision />
      <FounderMessage />
      <Faculty />
      <Achievements />
      <Gallery />
    </div>
  );
}