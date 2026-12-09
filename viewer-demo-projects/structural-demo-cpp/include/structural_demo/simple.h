#pragma once

#include <string>
#include <unordered_map>

#include "structural_demo/types.h"

namespace structural_demo {

struct RuleDecision {
  bool accepted{};
  int adjusted{};
};

class ClassF {
 public:
  explicit ClassF(TraceLog& trace) : trace_(trace) {}
  RuleDecision evaluate(const DemoRequest& request);

 private:
  TraceLog& trace_;
};

class ClassG {
 public:
  explicit ClassG(TraceLog& trace) : trace_(trace) {}
  int apply(const std::string& account, int delta);
  int read(const std::string& account) const;

 private:
  TraceLog& trace_;
  std::unordered_map<std::string, int> totals_;
};

class ClassE {
 public:
  ClassE(ClassF& rules, ClassG& state, TraceLog& trace) : rules_(rules), state_(state), trace_(trace) {}
  std::pair<bool, int> execute(const DemoRequest& request);

 private:
  ClassF& rules_;
  ClassG& state_;
  TraceLog& trace_;
};

}  // namespace structural_demo
