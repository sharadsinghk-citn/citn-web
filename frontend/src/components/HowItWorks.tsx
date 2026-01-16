"use client";

import { motion } from "framer-motion";
import {
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  TimelineOppositeContent,
  timelineOppositeContentClasses,
} from "@mui/lab";

export default function HowItWorks() {
  const steps = [
    {
      number: "01",
      title: "Enroll in Course",
      description: "Choose from our wide range of certified courses",
      color: "primary",
    },
    {
      number: "02",
      title: "Attend Classes",
      description: "Join interactive offline/online sessions",
      color: "secondary",
    },
    {
      number: "03",
      title: "Practice Projects",
      description: "Work on real-world projects & assignments",
      color: "success",
    },
    {
      number: "04",
      title: "Get Certified",
      description: "Receive globally recognized certification",
      color: "warning",
    },
  ];

  return (
    <section className="py-16 md:py-20 bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10 md:mb-12"
        >
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 mb-3 md:mb-4">
            Your Learning <span className="text-amber-500">Journey</span>
          </h2>
          <p className="text-base sm:text-lg text-gray-600 max-w-3xl mx-auto">
            A structured path to mastering new skills and advancing your career.
          </p>
        </motion.div>

        <Timeline
          position="alternate"
          sx={{
            [`& .${timelineOppositeContentClasses.root}`]: {
              flex: { xs: 0, md: 1 },
            },
          }}
        >
          {steps.map((step, index) => (
            <TimelineItem key={index}>
              <TimelineOppositeContent
                className="hidden md:block text-gray-500 font-bold"
              >
                Step {step.number}
              </TimelineOppositeContent>

              <TimelineSeparator>
                <motion.div
                  initial={{ scale: 0 }}
                  whileInView={{ scale: 1 }}
                  transition={{ delay: index * 0.2 }}
                  viewport={{ once: true }}
                >
                  <TimelineDot color={step.color as any} />
                </motion.div>

                {index !== steps.length - 1 && <TimelineConnector />}
              </TimelineSeparator>

              <TimelineContent className="px-2 sm:px-4">
                <motion.div
                  initial={{
                    opacity: 0,
                    x: index % 2 === 0 ? -40 : 40,
                  }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{
                    delay: index * 0.2,
                    duration: 0.4,
                  }}
                  viewport={{ once: true }}
                  className="bg-white p-4 sm:p-6 rounded-xl shadow-md border border-gray-100"
                >
                  <div className="md:hidden text-sm font-bold text-amber-500 mb-1">
                    Step {step.number}
                  </div>

                  <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">
                    {step.title}
                  </h3>

                  <p className="text-sm sm:text-base text-gray-600">
                    {step.description}
                  </p>
                </motion.div>
              </TimelineContent>
            </TimelineItem>
          ))}
        </Timeline>
      </div>
    </section>
  );
}
