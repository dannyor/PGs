#pragma once

#include <string>

#include "structural_demo/durable.h"
#include "structural_demo/nested.h"
#include "structural_demo/parallel.h"
#include "structural_demo/simple.h"
#include "structural_demo/types.h"

namespace structural_demo {

class ClassB {
 public:
  explicit ClassB(TraceLog& trace) : trace_(trace) {}
  std::string accept(const std::string& raw);

 private:
  TraceLog& trace_;
};

class ClassC {
 public:
  explicit ClassC(TraceLog& trace) : trace_(trace) {}
  DemoRequest parse(const std::string& raw);

 private:
  TraceLog& trace_;
};

class ClassD {
 public:
  ClassD(ClassE& simple, ClassH& nested, ClassM& parallel, ClassQ& durable, TraceLog& trace)
      : simple_(simple), nested_(nested), parallel_(parallel), durable_(durable), trace_(trace) {}
  DemoResult route(ScenarioName scenario, const DemoRequest& request);

 private:
  ClassE& simple_;
  ClassH& nested_;
  ClassM& parallel_;
  ClassQ& durable_;
  TraceLog& trace_;
};

class ClassA {
 public:
  ClassA(ClassB& gateway, ClassC& parser, ClassD& router, TraceLog& trace)
      : gateway_(gateway), parser_(parser), router_(router), trace_(trace) {}
  DemoResult run(ScenarioName scenario, const DemoRequest& input);

 private:
  ClassB& gateway_;
  ClassC& parser_;
  ClassD& router_;
  TraceLog& trace_;
};

}  // namespace structural_demo
