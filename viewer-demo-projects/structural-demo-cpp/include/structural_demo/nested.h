#pragma once

#include <string>
#include <vector>

#include "structural_demo/types.h"

namespace structural_demo {

struct EnrichedRequest : DemoRequest {
  std::vector<std::string> normalized_tags;
};

class ClassI {
 public:
  explicit ClassI(TraceLog& trace) : trace_(trace) {}
  bool authorize(const DemoRequest& request);

 private:
  TraceLog& trace_;
};

class ClassJ {
 public:
  explicit ClassJ(TraceLog& trace) : trace_(trace) {}
  EnrichedRequest enrich(const DemoRequest& request);

 private:
  TraceLog& trace_;
};

class ClassK {
 public:
  explicit ClassK(TraceLog& trace) : trace_(trace) {}
  int calculate(const EnrichedRequest& request);

 private:
  TraceLog& trace_;
};

class ClassL {
 public:
  explicit ClassL(TraceLog& trace) : trace_(trace) {}
  int record_audit(const std::string& request_id, int value);

 private:
  TraceLog& trace_;
  std::vector<std::string> entries_;
};

struct NestedResult {
  bool accepted{};
  int value{};
  int audit_revision{};
};

class ClassH {
 public:
  ClassH(ClassI& authorization, ClassJ& enrichment, ClassK& pricing, ClassL& audit, TraceLog& trace)
      : authorization_(authorization), enrichment_(enrichment), pricing_(pricing), audit_(audit), trace_(trace) {}
  NestedResult execute(const DemoRequest& request);

 private:
  ClassI& authorization_;
  ClassJ& enrichment_;
  ClassK& pricing_;
  ClassL& audit_;
  TraceLog& trace_;
};

}  // namespace structural_demo
