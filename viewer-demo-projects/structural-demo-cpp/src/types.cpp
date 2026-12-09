#include "structural_demo/types.h"

#include <utility>

namespace structural_demo {

void TraceLog::record(std::string owner, std::string operation, std::string detail) {
  std::lock_guard<std::mutex> lock(mutex_);
  events_.push_back({std::move(owner), std::move(operation), std::move(detail)});
}

std::vector<TraceEvent> TraceLog::events() const {
  std::lock_guard<std::mutex> lock(mutex_);
  return events_;
}

std::string to_string(ScenarioName scenario) {
  switch (scenario) {
    case ScenarioName::Scenario1: return "Scenario1";
    case ScenarioName::Scenario2: return "Scenario2";
    case ScenarioName::Scenario3: return "Scenario3";
    case ScenarioName::Scenario4: return "Scenario4";
  }
  return "unknown";
}

}  // namespace structural_demo
