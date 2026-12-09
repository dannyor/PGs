#pragma once

#include <string>
#include <unordered_map>
#include <vector>

#include "structural_demo/types.h"

namespace structural_demo {

struct StoredRecord {
  int revision{};
  int value{};
};

class ClassR {
 public:
  explicit ClassR(TraceLog& trace) : trace_(trace) {}
  StoredRecord load(const std::string& id);
  void save(const std::string& id, StoredRecord next);

 private:
  TraceLog& trace_;
  std::unordered_map<std::string, StoredRecord> records_;
};

class ClassS {
 public:
  explicit ClassS(TraceLog& trace) : trace_(trace) {}
  void append(const std::string& id, int revision, int value);

 private:
  TraceLog& trace_;
  std::vector<std::string> entries_;
};

class ClassT {
 public:
  explicit ClassT(TraceLog& trace) : trace_(trace) {}
  void notify(const std::string& account, int revision);

 private:
  TraceLog& trace_;
  int delivered_{};
};

class ClassQ {
 public:
  ClassQ(ClassR& repository, ClassS& journal, ClassT& notifications, TraceLog& trace)
      : repository_(repository), journal_(journal), notifications_(notifications), trace_(trace) {}
  StoredRecord execute(const DemoRequest& request);

 private:
  ClassR& repository_;
  ClassS& journal_;
  ClassT& notifications_;
  TraceLog& trace_;
};

}  // namespace structural_demo
