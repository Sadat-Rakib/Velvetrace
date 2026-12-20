# Run with: ruby -Ilib test/test_velvetrace.rb
require "json"
require "minitest/autorun"
require_relative "../lib/velvetrace"

class FakeTransport
  attr_reader :calls

  def initialize(responses)
    @responses = responses.dup
    @calls = []
  end

  def call(method, url, headers, body, _timeout)
    @calls << [method, url, headers, body]
    status, payload = @responses.shift || [200, {}]
    [status, JSON.generate(payload)]
  end
end

class VelvetraceTest < Minitest::Test
  def make(transport, **kwargs)
    Velvetrace::Client.new(website_id: "site-1",
                      base_url: "https://velvetrace.example.com/",
                      transport: transport, flush_interval: 0,
                      retry_base: 0.001, **kwargs)
  end

  def test_batch_of_every_capture_kind
    transport = FakeTransport.new([[200, [{ "cache" => "tok" }]]])
    velvetrace = make(transport, api_key: "key-1")
    velvetrace.pageview(url: "https://shop.example.com/pricing", title: "Pricing")
    velvetrace.identify("user-9", { "plan" => "pro" })
    velvetrace.group("company", "acme", { "seats" => 12 })
    velvetrace.track("signup", { "source" => "docs" })
    velvetrace.revenue(49, currency: "EUR")
    velvetrace.ai_generation(model: "m1", prompt_tokens: 10, completion_tokens: 5)
    assert_equal({ sent: 6, dropped: 0 }, velvetrace.flush)
    _method, url, headers, body = transport.calls[0]
    assert_equal "https://velvetrace.example.com/api/batch", url
    assert_equal "key-1", headers["x-velvetrace-api-key"]
    items = JSON.parse(body)
    assert_equal "shop.example.com", items[0]["payload"]["hostname"]
    assert_equal "identify", items[1]["type"]
    assert_equal "acme", items[3]["payload"]["data"]["groupId"]
    assert_equal 49, items[4]["payload"]["data"]["revenue"]
    assert_equal 15, items[5]["payload"]["data"]["totalTokens"]
    velvetrace.shutdown
  end

  def test_opt_out_sends_nothing
    transport = FakeTransport.new([])
    velvetrace = make(transport)
    velvetrace.track("a")
    velvetrace.opt_out
    velvetrace.track("b")
    assert_equal({ sent: 0, dropped: 0 }, velvetrace.flush)
    assert_empty transport.calls
    assert_nil velvetrace.evaluate_flag("x")
    velvetrace.shutdown
  end

  def test_flag_evaluation_deterministic_one_exposure
    config = { "experiments" => [{ "key" => "checkout", "variants" => [
      { "name" => "control", "weight" => 50 },
      { "name" => "treatment", "weight" => 50 }
    ] }] }
    transport = FakeTransport.new([[200, config], [200, {}]])
    velvetrace = make(transport)
    first = velvetrace.evaluate_flag("checkout", distinct_id: "u1")
    assert_equal first, velvetrace.evaluate_flag("checkout", distinct_id: "u1")
    assert_includes %w[control treatment], first
    assert_nil velvetrace.evaluate_flag("missing")
    velvetrace.flush
    sends = transport.calls.select { |c| c[1].end_with?("/api/send") }
    assert_equal 1, sends.length
    velvetrace.shutdown
  end
end
