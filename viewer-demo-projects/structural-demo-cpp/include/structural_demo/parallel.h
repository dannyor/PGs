#pragma once

#include <vector>

#include "structural_demo/types.h"

namespace structural_demo {

class ClassN {
 public:
  explicit ClassN(TraceLog& trace) : trace_(trace) {}
  int read_primary(const DemoRequest& request);

 private:
  TraceLog& trace_;
};

class ClassO {
 public:
  explicit ClassO(TraceLog& trace) : trace_(trace) {}
  int read_secondary(const DemoRequest& request);

 private:
  TraceLog& trace_;
};

class ClassP {
 public:
  explicit ClassP(TraceLog& trace) : trace_(trace) {}
  int compute(const DemoRequest& request);

 private:
  TraceLog& trace_;
  int runs_{};
};

struct ParallelResult {
  int value{};
  std::vector<int> parts;
};

class ClassM {
 public:
  ClassM(ClassN& primary, ClassO& secondary, ClassP& worker, TraceLog& trace)
      : primary_(primary), secondary_(secondary), worker_(worker), trace_(trace) {}
  ParallelResult execute(const DemoRequest& request);

 private:
  ClassN& primary_;
  ClassO& secondary_;
  ClassP& worker_;
  TraceLog& trace_;
};

}  // namespace structural_demo
