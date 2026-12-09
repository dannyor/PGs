#include "structural_demo/core.h"

#include <sstream>
#include <stdexcept>

namespace structural_demo {

namespace {

std::vector<std::string> split(const std::string& value, char delimiter) {
  std::vector<std::string> parts;
  std::stringstream stream(value);
  std::string part;
  while (std::getline(stream, part, delimiter)) parts.push_back(part);
  return parts;
}

std::string serialize(const DemoRequest& request) {
  std::string tags;
  for (std::size_t index = 0; index < request.tags.size(); ++index) {
    if (index != 0) tags += ',';
    tags += request.tags[index];
  }
  return request.id + '|' + request.account + '|' + std::to_string(request.amount) + '|' + tags;
}

}  // namespace

std::string ClassB::accept(const std::string& raw) {
  const auto start = raw.find_first_not_of(" \t\n");
  const auto end = raw.find_last_not_of(" \t\n");
  if (start == std::string::npos) throw std::invalid_argument("request must not be empty");
  const auto trimmed = raw.substr(start, end - start + 1);
  trace_.record("ClassB", "accept", std::to_string(trimmed.size()));
  return trimmed;
}

DemoRequest ClassC::parse(const std::string& raw) {
  const auto parts = split(raw, '|');
  if (parts.size() != 4 || parts[0].empty() || parts[1].empty()) throw std::invalid_argument("request shape is invalid");
  DemoRequest request{parts[0], parts[1], std::stoi(parts[2]), parts[3].empty() ? std::vector<std::string>{} : split(parts[3], ',')};
  trace_.record("ClassC", "parse", request.id);
  return request;
}

DemoResult ClassD::route(ScenarioName scenario, const DemoRequest& request) {
  trace_.record("ClassD", "route", to_string(scenario));
  if (scenario == ScenarioName::Scenario1) {
    const auto [accepted, value] = simple_.execute(request);
    return {scenario, accepted, value, 0, {}};
  }
  if (scenario == ScenarioName::Scenario2) {
    const auto result = nested_.execute(request);
    return {scenario, result.accepted, result.value, result.audit_revision, {"nested"}};
  }
  if (scenario == ScenarioName::Scenario3) {
    const auto result = parallel_.execute(request);
    std::vector<std::string> details;
    for (const auto part : result.parts) details.push_back(std::to_string(part));
    return {scenario, true, result.value, 0, std::move(details)};
  }
  const auto result = durable_.execute(request);
  return {scenario, true, result.value, result.revision, {"persisted"}};
}

DemoResult ClassA::run(ScenarioName scenario, const DemoRequest& input) {
  trace_.record("ClassA", "run", to_string(scenario) + ":" + input.id);
  const auto raw = gateway_.accept(serialize(input));
  const auto request = parser_.parse(raw);
  const auto result = router_.route(scenario, request);
  trace_.record("ClassA", "complete", std::string(result.accepted ? "accepted:" : "rejected:") + std::to_string(result.value));
  return result;
}

}  // namespace structural_demo
