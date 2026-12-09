#pragma once

#include <mutex>
#include <string>
#include <vector>

namespace structural_demo {

enum class ScenarioName { Scenario1, Scenario2, Scenario3, Scenario4 };

struct DemoRequest {
  std::string id;
  std::string account;
  int amount{};
  std::vector<std::string> tags;
};

struct DemoResult {
  ScenarioName scenario{};
  bool accepted{};
  int value{};
  int revision{};
  std::vector<std::string> details;
};

struct TraceEvent {
  std::string owner;
  std::string operation;
  std::string detail;
};

class TraceLog {
 public:
  void record(std::string owner, std::string operation, std::string detail);
  std::vector<TraceEvent> events() const;

 private:
  mutable std::mutex mutex_;
  std::vector<TraceEvent> events_;
};

std::string to_string(ScenarioName scenario);

}  // namespace structural_demo
