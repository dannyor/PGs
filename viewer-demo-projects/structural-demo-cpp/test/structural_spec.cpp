#include <algorithm>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

#include "structural_demo/factory.h"

namespace {

using structural_demo::DemoRequest;
using structural_demo::ScenarioName;
using structural_demo::StructuralSystem;

void require(bool condition, const std::string& message) {
  if (!condition) throw std::runtime_error(message);
}

DemoRequest request() {
  return {"req-1", "acct", 20, {"priority", "discount"}};
}

void scenario1_simple_pipeline() {
  StructuralSystem system;
  const auto result = system.class_a.run(ScenarioName::Scenario1, request());
  require(result.accepted && result.value == 27, "Scenario1 must apply the accepted state change");
  const auto events = system.trace.events();
  const std::vector<std::string> expected{"ClassA", "ClassB", "ClassC", "ClassD", "ClassE", "ClassF", "ClassG", "ClassA"};
  std::vector<std::string> owners;
  for (const auto& event : events) owners.push_back(event.owner);
  require(owners == expected, "Scenario1 trace must preserve the simple call order");
}

void scenario2_nested_flow() {
  StructuralSystem system;
  const auto result = system.class_a.run(ScenarioName::Scenario2, request());
  require(result.accepted && result.value == 30 && result.revision == 1, "Scenario2 must calculate and audit once");
  const auto events = system.trace.events();
  for (const auto* owner : {"ClassH", "ClassI", "ClassJ", "ClassK", "ClassL"}) {
    require(std::any_of(events.begin(), events.end(), [owner](const auto& event) { return event.owner == owner; }),
            std::string("Scenario2 trace missing ") + owner);
  }
}

void scenario3_parallel_aggregation() {
  StructuralSystem system;
  const auto result = system.class_a.run(ScenarioName::Scenario3, request());
  require(result.value == 61, "Scenario3 must merge all three branch results");
  require(result.details == std::vector<std::string>({"25", "16", "20"}), "Scenario3 must expose branch values");
  const auto events = system.trace.events();
  for (const auto* owner : {"ClassN", "ClassO", "ClassP"}) {
    require(std::any_of(events.begin(), events.end(), [owner](const auto& event) { return event.owner == owner; }),
            std::string("Scenario3 trace missing ") + owner);
  }
}

void scenario4_durable_completion() {
  StructuralSystem system;
  const auto first = system.class_a.run(ScenarioName::Scenario4, request());
  const auto second = system.class_a.run(ScenarioName::Scenario4, request());
  require(first.value == 22 && first.revision == 1, "Scenario4 first revision is incorrect");
  require(second.value == 44 && second.revision == 2, "Scenario4 must restore and advance durable state");
  const auto events = system.trace.events();
  for (const auto* operation : {"save", "append", "notify"}) {
    require(std::count_if(events.begin(), events.end(), [operation](const auto& event) { return event.operation == operation; }) == 2,
            std::string("Scenario4 must perform two ") + operation + " operations");
  }
}

}  // namespace

int main() {
  try {
    scenario1_simple_pipeline();
    scenario2_nested_flow();
    scenario3_parallel_aggregation();
    scenario4_durable_completion();
    std::cout << "4 specification scenarios passed\n";
    return 0;
  } catch (const std::exception& error) {
    std::cerr << error.what() << '\n';
    return 1;
  }
}
